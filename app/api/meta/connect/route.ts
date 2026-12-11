import { NextResponse } from "next/server";
import { getOrCreateGuestUserId } from "@/lib/auth";
import { oauthUrl } from "@/lib/meta";

export const runtime = "nodejs";

// Kicks off Meta OAuth. State = session id so the callback can bind the token.
export async function GET() {
  if (!process.env.META_APP_ID || !process.env.META_REDIRECT_URI) {
    return NextResponse.json(
      { error: "meta_not_configured", message: "Set META_APP_ID / META_APP_SECRET / META_REDIRECT_URI in .env" },
      { status: 500 }
    );
  }
  const userId = await getOrCreateGuestUserId();
  return NextResponse.redirect(oauthUrl(userId));
}
