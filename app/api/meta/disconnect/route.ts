import { NextResponse } from "next/server";
import { getUserId } from "@/lib/auth";
import { clearConnection } from "@/lib/db";
import { baseUrl } from "@/lib/http";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const userId = await getUserId();
  if (userId) await clearConnection(userId);
  return NextResponse.redirect(`${baseUrl(req)}/`);
}
