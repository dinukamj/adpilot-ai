import { NextResponse } from "next/server";
import { exchangeCodeForToken, longLivedToken, getAdAccounts } from "@/lib/meta";
import { saveConnection } from "@/lib/db";
import { baseUrl } from "@/lib/http";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state"); // = session id
  const error = url.searchParams.get("error");
  const to = (path: string) => NextResponse.redirect(`${baseUrl(req)}${path}`);

  if (error) return to("/app?connect=denied");
  if (!code || !state) return to("/app?connect=error");

  try {
    const shortToken = await exchangeCodeForToken(code);
    const token = await longLivedToken(shortToken);
    const accounts = await getAdAccounts(token).catch(() => []);
    await saveConnection(state, {
      provider: "meta",
      accessToken: token,
      connectedAt: new Date().toISOString(),
      accounts: accounts.map((a) => ({ id: a.id, name: a.name, currency: a.currency })),
    });
    return to("/app?connect=ok");
  } catch (err) {
    return to(`/app?connect=error&msg=${encodeURIComponent((err as Error).message)}`);
  }
}
