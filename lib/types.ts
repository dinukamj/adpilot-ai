import type { AdAccount, Campaign, Insight } from "./meta";

export type Plan = "free" | "pro" | "premium";

export type User = {
  id: string;
  email: string | null;
  passwordHash: string | null;
  isGuest: boolean;
  createdAt: string;
  plan: Plan;
  stripeCustomerId?: string | null;
  stripeSubscriptionId?: string | null;
};

export type Session = {
  token: string;
  userId: string;
  expiresAt: string;
};

export type Connection = {
  provider: "meta" | "demo";
  accessToken: string; // plaintext in memory; encrypted at rest (facade handles crypto)
  connectedAt: string;
  accounts?: { id: string; name: string; currency?: string }[];
};

export type DemoState = {
  accounts: AdAccount[];
  campaigns: Campaign[];
  insights: Insight[];
};

export type AuditAction = {
  id: string;
  userId: string;
  createdAt: string;
  kind: "pause_campaign" | "budget_change";
  status: "pending" | "applied" | "rejected" | "undone" | "failed";
  target: { campaignId: string; campaignName?: string; adAccountId?: string };
  summary: string;
  dryRun: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  appliedAt?: string;
  error?: string;
};

/** The storage contract both backends (Postgres + JSON) implement. */
export interface StoreBackend {
  createUser(u: User): Promise<void>;
  getUserByEmail(email: string): Promise<User | null>;
  getUserById(id: string): Promise<User | null>;
  updateUser(id: string, patch: Partial<User>): Promise<void>;
  getUserByStripeCustomerId(customerId: string): Promise<User | null>;

  createSession(s: Session): Promise<void>;
  getSessionUser(token: string): Promise<User | null>;
  deleteSession(token: string): Promise<void>;

  getConnection(userId: string): Promise<Connection | null>;
  saveConnection(userId: string, conn: Connection): Promise<void>;
  clearConnection(userId: string): Promise<void>;

  addAudit(a: AuditAction): Promise<void>;
  getAudit(userId: string): Promise<AuditAction[]>;
  getAuditAction(id: string): Promise<AuditAction | null>;
  updateAudit(id: string, patch: Partial<AuditAction>): Promise<AuditAction | null>;

  getDemoState(userId: string): Promise<DemoState | null>;
  saveDemoState(userId: string, state: DemoState): Promise<void>;
}
