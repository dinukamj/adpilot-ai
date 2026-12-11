import * as meta from "./meta";
import * as mock from "./mockMeta";
import type { AdAccount, Campaign, Insight } from "./meta";

/**
 * Provider-agnostic ads backend. Every read/write goes through here so tools and
 * the action routes don't care whether they're talking to the live Graph API or
 * demo mock state. Branch on the connection provider once, here.
 */
export type AdsCtx = { sid: string; provider: "meta" | "demo"; token: string };

const isDemo = (c: AdsCtx) => c.provider === "demo";

export function listAccounts(c: AdsCtx): Promise<AdAccount[]> {
  return isDemo(c) ? mock.getAdAccounts(c.sid) : meta.getAdAccounts(c.token);
}

export function campaigns(c: AdsCtx, adAccountId: string): Promise<Campaign[]> {
  return isDemo(c) ? mock.getCampaigns(c.sid, adAccountId) : meta.getCampaigns(c.token, adAccountId);
}

export function insights(c: AdsCtx, adAccountId: string, datePreset: string): Promise<Insight[]> {
  return isDemo(c)
    ? mock.getInsights(c.sid, adAccountId, datePreset)
    : meta.getInsights(c.token, adAccountId, datePreset, "account");
}

export function getCampaign(c: AdsCtx, id: string): Promise<Campaign> {
  return isDemo(c) ? mock.getCampaign(c.sid, id) : meta.getCampaign(c.token, id);
}

export function setStatus(c: AdsCtx, id: string, status: "ACTIVE" | "PAUSED"): Promise<void> {
  return isDemo(c) ? mock.setCampaignStatus(c.sid, id, status) : meta.setCampaignStatus(c.token, id, status);
}

export function setDailyBudget(c: AdsCtx, id: string, minor: number): Promise<void> {
  return isDemo(c) ? mock.setCampaignDailyBudget(c.sid, id, minor) : meta.setCampaignDailyBudget(c.token, id, minor);
}
