import type { DemoState } from "./db";

/**
 * Seed data for demo mode — a realistic small Meta ad account with a couple of
 * obvious wasted-spend campaigns so the analyze → propose → approve → undo flow
 * has something meaningful to act on. Budgets/spend in USD; budgets stored in
 * minor units (cents) as the real Graph API returns them.
 */
export function seedDemo(): DemoState {
  const accountId = "act_demo_1";
  return {
    accounts: [{ id: accountId, name: "Acme Growth (Demo)", currency: "USD", account_status: 1 }],
    campaigns: [
      c("c_ret", "Retargeting – Warm Audiences", 3000, "OUTCOME_SALES"),
      c("c_pros", "Prospecting – Broad", 2500, "OUTCOME_SALES"),
      c("c_brand", "Brand Awareness – Video Views", 2000, "OUTCOME_AWARENESS"),
      c("c_lal", "Lookalike 1% – Purchases", 3500, "OUTCOME_SALES"),
      c("c_promo", "Old Promo – Summer Sale", 1500, "OUTCOME_SALES"),
      c("c_test", "Test – Interest Stacking", 1800, "OUTCOME_TRAFFIC"),
    ],
    insights: [
      ins("c_ret", "Retargeting – Warm Audiences", 320.4, 41000, 640, 48),
      ins("c_pros", "Prospecting – Broad", 210.1, 33000, 380, 12),
      ins("c_brand", "Brand Awareness – Video Views", 180.0, 90000, 210, 0),
      ins("c_lal", "Lookalike 1% – Purchases", 260.75, 38000, 520, 41),
      ins("c_promo", "Old Promo – Summer Sale", 95.2, 8000, 60, 1),
      ins("c_test", "Test – Interest Stacking", 140.5, 12000, 95, 0),
    ],
  };
}

function c(id: string, name: string, dailyBudgetMinor: number, objective: string) {
  return {
    id,
    name,
    status: "ACTIVE",
    effective_status: "ACTIVE",
    daily_budget: String(dailyBudgetMinor),
    objective,
  };
}

function ins(
  campaign_id: string,
  campaign_name: string,
  spend: number,
  impressions: number,
  clicks: number,
  conversions: number
) {
  const ctr = impressions ? (clicks / impressions) * 100 : 0;
  const cpc = clicks ? spend / clicks : 0;
  return {
    campaign_id,
    campaign_name,
    spend: spend.toFixed(2),
    impressions: String(impressions),
    clicks: String(clicks),
    ctr: ctr.toFixed(2),
    cpc: cpc.toFixed(2),
    actions: conversions > 0 ? [{ action_type: "purchase", value: String(conversions) }] : [],
  };
}
