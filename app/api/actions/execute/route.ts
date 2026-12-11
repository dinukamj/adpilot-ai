import { NextResponse } from "next/server";
import { getUserId } from "@/lib/auth";
import { getConnection, getAuditAction, updateAudit, getUserById } from "@/lib/db";
import { canApplyRealChanges } from "@/lib/plans";
import * as ads from "@/lib/ads";

export const runtime = "nodejs";

/**
 * Apply a previously-proposed change. This is the ONLY place the app mutates a
 * live ad account, and it only runs on explicit user approval. It captures the
 * before-state first so the change is reversible (undo).
 */
export async function POST(req: Request) {
  const userId = await getUserId();
  const conn = userId ? await getConnection(userId) : null;
  if (!userId || !conn) return NextResponse.json({ error: "not_connected" }, { status: 401 });

  const { id } = await req.json();
  const action = await getAuditAction(id);
  if (!action || action.userId !== userId) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (action.status !== "pending")
    return NextResponse.json({ error: "not_pending", action }, { status: 409 });

  // Plan gate: applying changes to a REAL account requires Premium. Demo applies
  // are always allowed (fake data) so anyone can experience the full flow.
  if (conn.provider !== "demo") {
    const user = await getUserById(userId);
    if (!user || !canApplyRealChanges(user.plan)) {
      return NextResponse.json(
        {
          error: "upgrade_required",
          message: "Applying changes to a live account requires the Premium plan.",
        },
        { status: 402 }
      );
    }
  }

  const c: ads.AdsCtx = { sid: userId, provider: conn.provider, token: conn.accessToken };
  try {
    // Capture before-state for undo.
    const current = await ads.getCampaign(c, action.target.campaignId);
    const before = {
      status: current.status,
      daily_budget_minor: current.daily_budget ? Number(current.daily_budget) : null,
    };

    if (action.kind === "pause_campaign") {
      await ads.setStatus(c, action.target.campaignId, "PAUSED");
    } else if (action.kind === "budget_change") {
      const newMinor = Number((action.after as { daily_budget_minor: number }).daily_budget_minor);
      await ads.setDailyBudget(c, action.target.campaignId, newMinor);
    }

    const updated = await updateAudit(id, {
      status: "applied",
      appliedAt: new Date().toISOString(),
      before,
    });
    return NextResponse.json({ ok: true, action: updated });
  } catch (err) {
    const updated = await updateAudit(id, { status: "failed", error: (err as Error).message });
    return NextResponse.json({ error: "apply_failed", message: (err as Error).message, action: updated }, { status: 200 });
  }
}
