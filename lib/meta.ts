/**
 * Thin Meta Marketing (Graph) API client. All calls are typed at the edges and
 * throw a MetaError with the Graph API's own message so the model/UI can show
 * something actionable rather than a bare 400.
 */

const GRAPH_VERSION = process.env.META_GRAPH_VERSION || "v21.0";
const BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;

export class MetaError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "MetaError";
  }
}

async function graph<T>(
  pathAndQuery: string,
  token: string,
  init?: RequestInit
): Promise<T> {
  const sep = pathAndQuery.includes("?") ? "&" : "?";
  const url = `${BASE}/${pathAndQuery}${sep}access_token=${encodeURIComponent(token)}`;
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/x-www-form-urlencoded", ...(init?.headers || {}) },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = json?.error?.message || `Meta API error (${res.status})`;
    throw new MetaError(msg, res.status);
  }
  return json as T;
}

export type AdAccount = { id: string; name: string; currency?: string; account_status?: number };
export type Campaign = {
  id: string;
  name: string;
  status: string;
  effective_status?: string;
  daily_budget?: string; // in minor units (cents)
  lifetime_budget?: string;
  objective?: string;
};
export type Insight = {
  campaign_id?: string;
  campaign_name?: string;
  spend?: string;
  impressions?: string;
  clicks?: string;
  ctr?: string;
  cpc?: string;
  actions?: { action_type: string; value: string }[];
};

// --- OAuth ---

export function oauthUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: process.env.META_APP_ID || "",
    redirect_uri: process.env.META_REDIRECT_URI || "",
    state,
    // ads_read = analytics; ads_management = pause/edit campaigns
    scope: "ads_read,ads_management",
    response_type: "code",
  });
  return `https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth?${params}`;
}

export async function exchangeCodeForToken(code: string): Promise<string> {
  const params = new URLSearchParams({
    client_id: process.env.META_APP_ID || "",
    client_secret: process.env.META_APP_SECRET || "",
    redirect_uri: process.env.META_REDIRECT_URI || "",
    code,
  });
  const data = await graph<{ access_token: string }>(
    `oauth/access_token?${params}`,
    "" // token comes back in body; access_token param appended is harmless/empty
  ).catch(async () => {
    // oauth/access_token doesn't take an access_token param; call directly.
    const res = await fetch(`${BASE}/oauth/access_token?${params}`);
    const j = await res.json();
    if (!res.ok) throw new MetaError(j?.error?.message || "token exchange failed", res.status);
    return j as { access_token: string };
  });
  return data.access_token;
}

/** Upgrade a short-lived token to a long-lived (~60 day) token. */
export async function longLivedToken(shortToken: string): Promise<string> {
  const params = new URLSearchParams({
    grant_type: "fb_exchange_token",
    client_id: process.env.META_APP_ID || "",
    client_secret: process.env.META_APP_SECRET || "",
    fb_exchange_token: shortToken,
  });
  const res = await fetch(`${BASE}/oauth/access_token?${params}`);
  const j = await res.json();
  if (!res.ok) return shortToken; // fall back to short token if exchange not permitted
  return (j as { access_token: string }).access_token;
}

// --- Reads ---

export async function getAdAccounts(token: string): Promise<AdAccount[]> {
  const data = await graph<{ data: AdAccount[] }>(
    `me/adaccounts?fields=name,currency,account_status`,
    token
  );
  return data.data || [];
}

export async function getCampaigns(token: string, adAccountId: string): Promise<Campaign[]> {
  const acct = normalizeAccountId(adAccountId);
  const data = await graph<{ data: Campaign[] }>(
    `${acct}/campaigns?fields=name,status,effective_status,daily_budget,lifetime_budget,objective&limit=200`,
    token
  );
  return data.data || [];
}

export async function getCampaign(token: string, campaignId: string): Promise<Campaign> {
  return graph<Campaign>(
    `${campaignId}?fields=name,status,effective_status,daily_budget,lifetime_budget,objective`,
    token
  );
}

export async function getInsights(
  token: string,
  objectId: string,
  datePreset = "last_30d",
  level: "campaign" | "account" = "campaign"
): Promise<Insight[]> {
  const acct = level === "account" ? normalizeAccountId(objectId) : objectId;
  const fields = "campaign_id,campaign_name,spend,impressions,clicks,ctr,cpc,actions";
  const data = await graph<{ data: Insight[] }>(
    `${acct}/insights?level=${level}&fields=${fields}&date_preset=${datePreset}&limit=500`,
    token
  );
  return data.data || [];
}

// --- Writes (only ever called after explicit user approval) ---

export async function pauseCampaign(token: string, campaignId: string): Promise<void> {
  await graph(`${campaignId}`, token, {
    method: "POST",
    body: new URLSearchParams({ status: "PAUSED" }).toString(),
  });
}

export async function setCampaignStatus(
  token: string,
  campaignId: string,
  status: "ACTIVE" | "PAUSED"
): Promise<void> {
  await graph(`${campaignId}`, token, {
    method: "POST",
    body: new URLSearchParams({ status }).toString(),
  });
}

export async function setCampaignDailyBudget(
  token: string,
  campaignId: string,
  dailyBudgetMinor: number
): Promise<void> {
  await graph(`${campaignId}`, token, {
    method: "POST",
    body: new URLSearchParams({ daily_budget: String(Math.round(dailyBudgetMinor)) }).toString(),
  });
}

// --- helpers ---

export function normalizeAccountId(id: string): string {
  return id.startsWith("act_") ? id : `act_${id}`;
}

/** Sum conversion-like actions from an insight row. */
export function conversionsFrom(insight: Insight): number {
  const wanted = new Set([
    "purchase",
    "offsite_conversion.fb_pixel_purchase",
    "lead",
    "offsite_conversion.fb_pixel_lead",
    "complete_registration",
  ]);
  return (insight.actions || [])
    .filter((a) => wanted.has(a.action_type))
    .reduce((sum, a) => sum + Number(a.value || 0), 0);
}
