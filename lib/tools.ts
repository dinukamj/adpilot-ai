import { randomUUID } from "crypto";
import type Anthropic from "@anthropic-ai/sdk";
import * as meta from "./meta";
import * as ads from "./ads";
import { addAudit, type AuditAction } from "./db";

/**
 * Tool surface exposed to Claude.
 *
 * READ tools execute inline and return live Meta data.
 * PROPOSE tools are the trust boundary: they NEVER mutate the ad account. They
 * compute a dry-run preview, log a `pending` audit row, and return an ack. The
 * actual write happens only after the human approves it in the UI, via
 * /api/actions/execute. This is what makes it safe to give an AI write access.
 */

export const TOOLS: Anthropic.Tool[] = [
  {
    name: "list_ad_accounts",
    description:
      "List the Meta ad accounts the connected user can access (id, name, currency). Call this first if you don't yet know which account to work in.",
    input_schema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "get_campaigns",
    description:
      "List campaigns in an ad account with their status, objective, and daily/lifetime budget.",
    input_schema: {
      type: "object",
      properties: {
        ad_account_id: { type: "string", description: "Ad account id, e.g. act_123 or 123" },
      },
      required: ["ad_account_id"],
      additionalProperties: false,
    },
  },
  {
    name: "get_performance",
    description:
      "Get performance insights (spend, impressions, clicks, CTR, CPC, conversions) for an ad account, broken down by campaign, over a date range.",
    input_schema: {
      type: "object",
      properties: {
        ad_account_id: { type: "string", description: "Ad account id, e.g. act_123 or 123" },
        date_preset: {
          type: "string",
          enum: ["today", "yesterday", "last_7d", "last_14d", "last_30d", "last_90d"],
          description: "Date range preset. Default last_30d.",
        },
      },
      required: ["ad_account_id"],
      additionalProperties: false,
    },
  },
  {
    name: "find_wasted_spend",
    description:
      "Analyze an ad account and flag campaigns that appear to be wasting spend: high spend with zero/low conversions, or a cost-per-conversion far above the account average. Returns a ranked list with the reason for each flag.",
    input_schema: {
      type: "object",
      properties: {
        ad_account_id: { type: "string" },
        date_preset: {
          type: "string",
          enum: ["last_7d", "last_14d", "last_30d", "last_90d"],
        },
        min_spend: {
          type: "number",
          description: "Only flag campaigns whose spend exceeds this amount (account currency). Default 50.",
        },
      },
      required: ["ad_account_id"],
      additionalProperties: false,
    },
  },
  {
    name: "propose_pause_campaign",
    description:
      "Propose pausing a campaign. This does NOT pause it — it queues the change for the user to approve. Use when you've identified a campaign that should be paused (e.g. wasted spend). Always explain why in your message to the user.",
    input_schema: {
      type: "object",
      properties: {
        ad_account_id: { type: "string" },
        campaign_id: { type: "string" },
        campaign_name: { type: "string" },
        reason: { type: "string", description: "Why this campaign should be paused." },
      },
      required: ["ad_account_id", "campaign_id", "reason"],
      additionalProperties: false,
    },
  },
  {
    name: "propose_budget_change",
    description:
      "Propose changing a campaign's daily budget. Does NOT apply the change — queues it for user approval. Amount is in the account's major currency units (e.g. dollars), not cents.",
    input_schema: {
      type: "object",
      properties: {
        ad_account_id: { type: "string" },
        campaign_id: { type: "string" },
        campaign_name: { type: "string" },
        new_daily_budget: { type: "number", description: "New daily budget in major units (e.g. 25 = $25/day)." },
        reason: { type: "string" },
      },
      required: ["ad_account_id", "campaign_id", "new_daily_budget", "reason"],
      additionalProperties: false,
    },
  },
];

export type ToolCtx = {
  sid: string;
  provider: "meta" | "demo";
  token: string;
  // Proposals created during this turn, surfaced to the UI for approval.
  pending: AuditAction[];
};

type Json = Record<string, unknown>;

function adsCtx(ctx: ToolCtx): ads.AdsCtx {
  return { sid: ctx.sid, provider: ctx.provider, token: ctx.token };
}

export async function executeTool(name: string, input: Json, ctx: ToolCtx): Promise<string> {
  const c = adsCtx(ctx);
  switch (name) {
    case "list_ad_accounts": {
      const accts = await ads.listAccounts(c);
      return json(accts);
    }
    case "get_campaigns": {
      const camps = await ads.campaigns(c, String(input.ad_account_id));
      return json(camps.map(fmtCampaign));
    }
    case "get_performance": {
      const rows = await ads.insights(
        c,
        String(input.ad_account_id),
        (input.date_preset as string) || "last_30d"
      );
      return json(rows.map(fmtInsight));
    }
    case "find_wasted_spend": {
      return json(
        await findWastedSpend(
          c,
          String(input.ad_account_id),
          (input.date_preset as string) || "last_30d",
          Number(input.min_spend ?? 50)
        )
      );
    }
    case "propose_pause_campaign": {
      const action: AuditAction = {
        id: randomUUID(),
        userId: ctx.sid,
        createdAt: new Date().toISOString(),
        kind: "pause_campaign",
        status: "pending",
        target: {
          campaignId: String(input.campaign_id),
          campaignName: input.campaign_name ? String(input.campaign_name) : undefined,
          adAccountId: String(input.ad_account_id),
        },
        summary: `Pause "${input.campaign_name || input.campaign_id}"`,
        dryRun: `Campaign ${input.campaign_name || input.campaign_id} will be set to PAUSED. ` +
          `Spend stops immediately; the campaign can be re-activated (undo available). Reason: ${input.reason}`,
      };
      await addAudit(action);
      ctx.pending.push(action);
      return json({
        proposal_id: action.id,
        status: "pending_user_approval",
        note: "Recorded and shown to the user for approval. Do not assume it is applied.",
      });
    }
    case "propose_budget_change": {
      const newMinor = Math.round(Number(input.new_daily_budget) * 100);
      const action: AuditAction = {
        id: randomUUID(),
        userId: ctx.sid,
        createdAt: new Date().toISOString(),
        kind: "budget_change",
        status: "pending",
        target: {
          campaignId: String(input.campaign_id),
          campaignName: input.campaign_name ? String(input.campaign_name) : undefined,
          adAccountId: String(input.ad_account_id),
        },
        summary: `Set daily budget of "${input.campaign_name || input.campaign_id}" to ${input.new_daily_budget}`,
        dryRun: `Daily budget will change to ${input.new_daily_budget} (${newMinor} minor units). Reason: ${input.reason}`,
        after: { daily_budget_minor: newMinor },
      };
      await addAudit(action);
      ctx.pending.push(action);
      return json({ proposal_id: action.id, status: "pending_user_approval" });
    }
    default:
      return json({ error: `unknown tool ${name}` });
  }
}

// --- wasted spend heuristic ---

export async function findWastedSpend(
  c: ads.AdsCtx,
  adAccountId: string,
  datePreset: string,
  minSpend: number
) {
  const rows = await ads.insights(c, adAccountId, datePreset);
  const enriched = rows.map((r) => {
    const spend = Number(r.spend || 0);
    const conv = meta.conversionsFrom(r);
    const cpa = conv > 0 ? spend / conv : Infinity;
    return { name: r.campaign_name, id: r.campaign_id, spend, conversions: conv, cpa, clicks: Number(r.clicks || 0) };
  });

  // Account-average CPA over converting campaigns, for outlier detection.
  const converting = enriched.filter((e) => e.conversions > 0);
  const avgCpa = converting.length
    ? converting.reduce((s, e) => s + e.cpa, 0) / converting.length
    : Infinity;

  const flagged = enriched
    .filter((e) => e.spend >= minSpend)
    .map((e) => {
      let reason: string | null = null;
      if (e.conversions === 0) reason = `Spent ${round(e.spend)} with 0 conversions in ${datePreset}.`;
      else if (isFinite(avgCpa) && e.cpa > avgCpa * 2)
        reason = `Cost per conversion ${round(e.cpa)} is >2x the account average ${round(avgCpa)}.`;
      return reason ? { ...e, cpa: isFinite(e.cpa) ? round(e.cpa) : null, reason } : null;
    })
    .filter(Boolean)
    .sort((a, b) => (b!.spend) - (a!.spend));

  return {
    date_preset: datePreset,
    account_avg_cpa: isFinite(avgCpa) ? round(avgCpa) : null,
    flagged_campaigns: flagged,
    total_flagged_spend: round(flagged.reduce((s, e) => s + (e!.spend), 0)),
  };
}

// --- formatting helpers ---

function fmtCampaign(c: meta.Campaign) {
  return {
    id: c.id,
    name: c.name,
    status: c.status,
    effective_status: c.effective_status,
    objective: c.objective,
    daily_budget: c.daily_budget ? Number(c.daily_budget) / 100 : null,
    lifetime_budget: c.lifetime_budget ? Number(c.lifetime_budget) / 100 : null,
  };
}

function fmtInsight(i: meta.Insight) {
  return {
    campaign_id: i.campaign_id,
    campaign_name: i.campaign_name,
    spend: Number(i.spend || 0),
    impressions: Number(i.impressions || 0),
    clicks: Number(i.clicks || 0),
    ctr: i.ctr ? Number(i.ctr) : null,
    cpc: i.cpc ? Number(i.cpc) : null,
    conversions: meta.conversionsFrom(i),
  };
}

function round(n: number) {
  return Math.round(n * 100) / 100;
}

function json(v: unknown): string {
  return JSON.stringify(v);
}
