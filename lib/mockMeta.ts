import { getDemoState, saveDemoState } from "./db";
import type { AdAccount, Campaign, Insight } from "./meta";

/**
 * Demo-mode backend. Mirrors the function surface of lib/meta.ts but reads and
 * writes the per-session DemoState instead of calling the Graph API. Writes
 * (pause / budget) actually mutate the mock campaigns, so approve + undo behave
 * exactly like the real thing.
 */

export async function getAdAccounts(sid: string): Promise<AdAccount[]> {
  return (await getDemoState(sid))?.accounts ?? [];
}

export async function getCampaigns(sid: string, _adAccountId: string): Promise<Campaign[]> {
  return (await getDemoState(sid))?.campaigns ?? [];
}

export async function getCampaign(sid: string, campaignId: string): Promise<Campaign> {
  const state = await getDemoState(sid);
  const camp = state?.campaigns.find((c) => c.id === campaignId);
  if (!camp) throw new Error(`Demo campaign ${campaignId} not found`);
  return camp;
}

export async function getInsights(sid: string, _adAccountId: string, _preset: string): Promise<Insight[]> {
  return (await getDemoState(sid))?.insights ?? [];
}

export async function setCampaignStatus(
  sid: string,
  campaignId: string,
  status: "ACTIVE" | "PAUSED"
): Promise<void> {
  const state = await getDemoState(sid);
  if (!state) throw new Error("Demo state missing");
  const camp = state.campaigns.find((c) => c.id === campaignId);
  if (!camp) throw new Error(`Demo campaign ${campaignId} not found`);
  camp.status = status;
  camp.effective_status = status;
  await saveDemoState(sid, state);
}

export async function setCampaignDailyBudget(
  sid: string,
  campaignId: string,
  dailyBudgetMinor: number
): Promise<void> {
  const state = await getDemoState(sid);
  if (!state) throw new Error("Demo state missing");
  const camp = state.campaigns.find((c) => c.id === campaignId);
  if (!camp) throw new Error(`Demo campaign ${campaignId} not found`);
  camp.daily_budget = String(Math.round(dailyBudgetMinor));
  await saveDemoState(sid, state);
}
