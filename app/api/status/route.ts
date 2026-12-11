import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { getConnection } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const user = await getUser();
  const conn = user ? await getConnection(user.id) : null;
  return NextResponse.json({
    authenticated: !!user,
    isGuest: user?.isGuest ?? false,
    email: user?.email ?? null,
    plan: user?.plan ?? "free",
    connected: !!conn,
    provider: conn?.provider ?? null,
    accounts: conn?.accounts ?? [],
    metaConfigured: !!(process.env.META_APP_ID && process.env.META_APP_SECRET),
  });
}
