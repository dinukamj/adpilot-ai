import { NextResponse } from "next/server";
import { getOrCreateGuestUserId } from "@/lib/auth";
import { saveConnection, saveDemoState } from "@/lib/db";
import { seedDemo } from "@/lib/mockData";
import { baseUrl } from "@/lib/http";

export const runtime = "nodejs";

/** Enter demo mode: seed a mock ad account and connect it — no keys required.
 *  Creates a guest user/session so it works with no signup. */
export async function GET(req: Request) {
  const userId = await getOrCreateGuestUserId();
  const state = seedDemo();
  await saveDemoState(userId, state);
  await saveConnection(userId, {
    provider: "demo",
    accessToken: "demo",
    connectedAt: new Date().toISOString(),
    accounts: state.accounts.map((a) => ({ id: a.id, name: a.name, currency: a.currency })),
  });
  return NextResponse.redirect(`${baseUrl(req)}/app?connect=demo`);
}
