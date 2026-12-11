import { NextResponse } from "next/server";
import { logout } from "@/lib/auth";
import { baseUrl } from "@/lib/http";

export const runtime = "nodejs";

export async function GET(req: Request) {
  await logout();
  return NextResponse.redirect(`${baseUrl(req)}/`);
}
