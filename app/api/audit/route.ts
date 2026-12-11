import { NextResponse } from "next/server";
import { getUserId } from "@/lib/auth";
import { getAudit } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const userId = await getUserId();
  const audit = userId ? await getAudit(userId) : [];
  return NextResponse.json({ audit });
}
