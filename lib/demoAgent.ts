import type Anthropic from "@anthropic-ai/sdk";
import * as ads from "./ads";
import * as meta from "./meta";
import { executeTool, findWastedSpend, type ToolCtx } from "./tools";
import type { RunResult } from "./anthropic";

/**
 * Scripted fallback "agent" for demo mode when no ANTHROPIC_API_KEY is set.
 * It pattern-matches the user's message to a handful of intents and drives the
 * SAME tool layer the real Claude agent uses — so proposals, the audit trail,
 * and approve/undo all behave identically. If a key IS present, the real Claude
 * agent runs instead (see the chat route).
 */
export async function scriptedAgent(
  history: Anthropic.MessageParam[],
  ctxBase: Omit<ToolCtx, "pending">
): Promise<RunResult> {
  const ctx: ToolCtx = { ...ctxBase, pending: [] };
  const c: ads.AdsCtx = { sid: ctx.sid, provider: ctx.provider, token: ctx.token };
  const accounts = await ads.listAccounts(c);
  const acctId = accounts[0]?.id ?? "act_demo_1";
  const text = lastUserText(history).toLowerCase();

  let reply: string;
  if (/pause|wast|cut|kill|zero conversion/.test(text)) {
    reply = await wasteFlow(c, ctx, acctId);
  } else if (/budget|scale|increase|decrease|lower|raise|reduce/.test(text)) {
    reply = await budgetFlow(c, ctx, acctId);
  } else if (/top|best|return|roi|performance|winning|which campaign/.test(text)) {
    reply = await topFlow(c, acctId);
  } else {
    reply = helpText();
  }

  return {
    messages: [...history, { role: "assistant", content: reply }],
    reply,
    pending: ctx.pending,
  };
}

async function wasteFlow(c: ads.AdsCtx, ctx: ToolCtx, acctId: string): Promise<string> {
  const waste = (await findWastedSpend(c, acctId, "last_30d", 50)) as {
    flagged_campaigns: { id: string; name: string; spend: number; reason: string }[];
    total_flagged_spend: number;
    account_avg_cpa: number | null;
  };
  const flagged = waste.flagged_campaigns || [];
  if (!flagged.length) {
    return "Good news — no campaigns are flagged as wasting spend over $50 in the last 30 days. Every campaign above that threshold is converting at a reasonable cost.";
  }
  const lines = flagged.map((f) => `- ${f.name} — ${money(f.spend)}. ${f.reason}`).join("\n");
  // Propose pausing each flagged campaign (up to 3) — same tool the real agent uses.
  for (const f of flagged.slice(0, 3)) {
    await executeTool(
      "propose_pause_campaign",
      { ad_account_id: acctId, campaign_id: f.id, campaign_name: f.name, reason: f.reason },
      ctx
    );
  }
  return (
    `I found ${flagged.length} campaign(s) likely wasting spend in the last 30 days ` +
    `(~${money(waste.total_flagged_spend)} total):\n\n${lines}\n\n` +
    `I've proposed pausing ${Math.min(3, flagged.length)} of them — review the dry-run and approve on the right. ` +
    `Nothing changes in the account until you click Approve.`
  );
}

async function topFlow(c: ads.AdsCtx, acctId: string): Promise<string> {
  const rows = await ads.insights(c, acctId, "last_30d");
  const mapped = rows
    .map((r) => {
      const spend = Number(r.spend || 0);
      const conv = meta.conversionsFrom(r);
      return { name: r.campaign_name || "—", spend, conv, cpa: conv > 0 ? spend / conv : Infinity };
    })
    .sort((a, b) => b.spend - a.spend);

  const top = mapped.slice(0, 5);
  const lines = top
    .map(
      (m) =>
        `- ${m.name} — ${money(m.spend)}, ${m.conv} conversion${m.conv === 1 ? "" : "s"}` +
        (isFinite(m.cpa) ? ` (${money(m.cpa)}/conv)` : " (no conversions)")
    )
    .join("\n");

  const best = mapped.filter((m) => m.conv > 0).sort((a, b) => a.cpa - b.cpa)[0];
  const bestLine = best
    ? `\n\nBest return right now: **${best.name}** at ${money(best.cpa)} per conversion.`
    : "";
  return `Top campaigns by spend (last 30 days):\n\n${lines}${bestLine}`;
}

async function budgetFlow(c: ads.AdsCtx, ctx: ToolCtx, acctId: string): Promise<string> {
  const waste = (await findWastedSpend(c, acctId, "last_30d", 50)) as {
    flagged_campaigns: { id: string; name: string; spend: number; reason: string }[];
  };
  const target = waste.flagged_campaigns?.[0];
  if (!target) {
    return "Nothing obviously over-budget right now. Ask me to find wasted spend, or name a campaign and a new daily budget.";
  }
  const camps = await ads.campaigns(c, acctId);
  const camp = camps.find((x) => x.id === target.id);
  const currentMajor = camp?.daily_budget ? Number(camp.daily_budget) / 100 : 20;
  const newMajor = Math.max(5, Math.round(currentMajor / 2));
  await executeTool(
    "propose_budget_change",
    {
      ad_account_id: acctId,
      campaign_id: target.id,
      campaign_name: target.name,
      new_daily_budget: newMajor,
      reason: `${target.reason} Cutting daily budget while you decide whether to keep it.`,
    },
    ctx
  );
  return (
    `${target.name} is a candidate to throttle: ${target.reason}\n\n` +
    `I've proposed lowering its daily budget from ${money(currentMajor)} to ${money(newMajor)} — approve on the right to apply.`
  );
}

function helpText(): string {
  return (
    "You're in **demo mode** with a sample Meta ad account (no keys needed). Try:\n\n" +
    "- “Where am I wasting spend in the last 30 days?”\n" +
    "- “Which campaigns have the best return right now?”\n" +
    "- “Pause anything spending over $50 with zero conversions.”\n\n" +
    "Any change I suggest is proposed for your approval, logged in the audit panel, and reversible."
  );
}

function lastUserText(history: Anthropic.MessageParam[]): string {
  const last = [...history].reverse().find((m) => m.role === "user");
  if (!last) return "";
  if (typeof last.content === "string") return last.content;
  // content blocks — pull text
  return (last.content as { type: string; text?: string }[])
    .filter((b) => b.type === "text")
    .map((b) => b.text || "")
    .join(" ");
}

function money(n: number): string {
  return `$${n.toFixed(2)}`;
}
