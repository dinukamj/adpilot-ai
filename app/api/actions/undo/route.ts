import { NextResponse } from "next/server";
import { getUserId } from "@/lib/auth";
import { getConnection, getAuditAction, updateAudit } from "@/lib/db";
import * as ads from "@/lib/ads";

export const runtime = "nodejs";

/** Revert an applied change back to its captured before-state. */
export async function POST(req: Request) {
  const userId = await getUserId();
  const conn = userId ? await getConnection(userId) : null;
  if (!userId || !conn) return NextResponse.json({ error: "not_connected" }, { status: 401 });

  const { id } = await req.json();
  const action = await getAuditAction(id);
  if (!action || action.userId !== userId) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (action.status !== "applied" || !action.before)
    return NextResponse.json({ error: "not_undoable" }, { status: 409 });

  const c: ads.AdsCtx = { sid: userId, provider: conn.provider, token: conn.accessToken };
  try {
    const before = action.before as { status?: string; daily_budget_minor?: number | null };
    if (action.kind === "pause_campaign") {
      await ads.setStatus(
        c,
        action.target.campaignId,
        (before.status as "ACTIVE" | "PAUSED") || "ACTIVE"
      );
    } else if (action.kind === "budget_change" && before.daily_budget_minor) {
      await ads.setDailyBudget(c, action.target.campaignId, before.daily_budget_minor);
    }
    const updated = await updateAudit(id, { status: "undone" });
    return NextResponse.json({ ok: true, action: updated });
  } catch (err) {
    return NextResponse.json({ error: "undo_failed", message: (err as Error).message }, { status: 200 });
  }
}
