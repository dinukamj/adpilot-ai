import { NextResponse } from "next/server";
import type Anthropic from "@anthropic-ai/sdk";
import { getUserId } from "@/lib/auth";
import { getConnection } from "@/lib/db";
import { runAgent } from "@/lib/anthropic";
import { scriptedAgent } from "@/lib/demoAgent";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const userId = await getUserId();
  const conn = userId ? await getConnection(userId) : null;
  if (!userId || !conn) {
    return NextResponse.json(
      { error: "not_connected", reply: "Connect a Meta Ads account first to start analyzing." },
      { status: 200 }
    );
  }

  let body: { messages?: Anthropic.MessageParam[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const history = body.messages || [];
  if (!history.length) return NextResponse.json({ error: "empty" }, { status: 400 });

  try {
    const ctx = { sid: userId, provider: conn.provider, token: conn.accessToken };
    const hasKey = !!process.env.ANTHROPIC_API_KEY;
    const isDemo = conn.provider === "demo";

    let result;
    if (hasKey) {
      try {
        // Real Claude — works over live Meta data or demo mock data alike.
        result = await runAgent(history, ctx);
      } catch (e) {
        // In demo mode we never want a missing/invalid key to break the flow:
        // fall back to the scripted agent. For live accounts, surface the error.
        if (isDemo) result = await scriptedAgent(history, ctx);
        else throw e;
      }
    } else {
      result = await scriptedAgent(history, ctx);
    }
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: "agent_error", reply: `Something went wrong: ${(err as Error).message}` },
      { status: 200 }
    );
  }
}
