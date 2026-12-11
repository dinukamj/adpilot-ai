import { Pool } from "pg";
import type { StoreBackend, User, Session, Connection, DemoState, AuditAction } from "../types";

/**
 * Postgres backend. Used when DATABASE_URL is set. The pool is created lazily
 * and the schema is created idempotently on first use, so a fresh database
 * "just works" — point DATABASE_URL at an empty DB and start the app.
 */

let pool: Pool | null = null;
let ready: Promise<void> | null = null;

function getPool(): Pool {
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.PGSSL ? { rejectUnauthorized: false } : undefined,
      max: 10,
    });
  }
  return pool;
}

function init(): Promise<void> {
  if (!ready) {
    ready = getPool()
      .query(
        `
        CREATE TABLE IF NOT EXISTS users (
          id text PRIMARY KEY,
          email text UNIQUE,
          password_hash text,
          is_guest boolean NOT NULL DEFAULT false,
          created_at timestamptz NOT NULL DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS sessions (
          token text PRIMARY KEY,
          user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          expires_at timestamptz NOT NULL
        );
        CREATE TABLE IF NOT EXISTS connections (
          user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
          provider text NOT NULL,
          access_token_enc text NOT NULL,
          connected_at timestamptz NOT NULL,
          accounts jsonb
        );
        CREATE TABLE IF NOT EXISTS audit (
          id text PRIMARY KEY,
          user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          created_at timestamptz NOT NULL,
          kind text NOT NULL,
          status text NOT NULL,
          target jsonb NOT NULL,
          summary text NOT NULL,
          dry_run text NOT NULL,
          before_state jsonb,
          after_state jsonb,
          applied_at timestamptz,
          error text
        );
        CREATE INDEX IF NOT EXISTS audit_user_idx ON audit(user_id, created_at DESC);
        CREATE TABLE IF NOT EXISTS demo_state (
          user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
          state jsonb NOT NULL
        );
        ALTER TABLE users ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT 'free';
        ALTER TABLE users ADD COLUMN IF NOT EXISTS stripe_customer_id text;
        ALTER TABLE users ADD COLUMN IF NOT EXISTS stripe_subscription_id text;
        CREATE INDEX IF NOT EXISTS users_stripe_cust_idx ON users(stripe_customer_id);
        `
      )
      .then(() => undefined);
  }
  return ready;
}

async function q<T = unknown>(text: string, params: unknown[] = []) {
  await init();
  return getPool().query<T & Record<string, unknown>>(text, params);
}

// --- row mappers ---
function toUser(r: Record<string, unknown>): User {
  return {
    id: r.id as string,
    email: (r.email as string) ?? null,
    passwordHash: (r.password_hash as string) ?? null,
    isGuest: r.is_guest as boolean,
    createdAt: new Date(r.created_at as string).toISOString(),
    plan: ((r.plan as string) ?? "free") as User["plan"],
    stripeCustomerId: (r.stripe_customer_id as string) ?? null,
    stripeSubscriptionId: (r.stripe_subscription_id as string) ?? null,
  };
}
function toConnection(r: Record<string, unknown>): Connection {
  return {
    provider: r.provider as "meta" | "demo",
    accessToken: r.access_token_enc as string,
    connectedAt: new Date(r.connected_at as string).toISOString(),
    accounts: (r.accounts as Connection["accounts"]) ?? [],
  };
}
function toAudit(r: Record<string, unknown>): AuditAction {
  return {
    id: r.id as string,
    userId: r.user_id as string,
    createdAt: new Date(r.created_at as string).toISOString(),
    kind: r.kind as AuditAction["kind"],
    status: r.status as AuditAction["status"],
    target: r.target as AuditAction["target"],
    summary: r.summary as string,
    dryRun: r.dry_run as string,
    before: (r.before_state as Record<string, unknown>) ?? undefined,
    after: (r.after_state as Record<string, unknown>) ?? undefined,
    appliedAt: r.applied_at ? new Date(r.applied_at as string).toISOString() : undefined,
    error: (r.error as string) ?? undefined,
  };
}

export const pgBackend: StoreBackend = {
  async createUser(u) {
    await q(
      `INSERT INTO users (id, email, password_hash, is_guest, created_at, plan)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [u.id, u.email, u.passwordHash, u.isGuest, u.createdAt, u.plan ?? "free"]
    );
  },
  async getUserByEmail(email) {
    const r = await q(`SELECT * FROM users WHERE lower(email)=lower($1)`, [email]);
    return r.rows[0] ? toUser(r.rows[0]) : null;
  },
  async getUserById(id) {
    const r = await q(`SELECT * FROM users WHERE id=$1`, [id]);
    return r.rows[0] ? toUser(r.rows[0]) : null;
  },
  async updateUser(id, patch) {
    const cols: Record<string, string> = {
      plan: "plan",
      stripeCustomerId: "stripe_customer_id",
      stripeSubscriptionId: "stripe_subscription_id",
      email: "email",
      passwordHash: "password_hash",
    };
    const sets: string[] = [];
    const vals: unknown[] = [id];
    for (const [k, col] of Object.entries(cols)) {
      if (k in patch) {
        vals.push((patch as Record<string, unknown>)[k]);
        sets.push(`${col}=$${vals.length}`);
      }
    }
    if (!sets.length) return;
    await q(`UPDATE users SET ${sets.join(", ")} WHERE id=$1`, vals);
  },
  async getUserByStripeCustomerId(customerId) {
    const r = await q(`SELECT * FROM users WHERE stripe_customer_id=$1`, [customerId]);
    return r.rows[0] ? toUser(r.rows[0]) : null;
  },

  async createSession(s) {
    await q(`INSERT INTO sessions (token, user_id, expires_at) VALUES ($1,$2,$3)`, [
      s.token,
      s.userId,
      s.expiresAt,
    ]);
  },
  async getSessionUser(token) {
    const r = await q(
      `SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id
       WHERE s.token=$1 AND s.expires_at > now()`,
      [token]
    );
    return r.rows[0] ? toUser(r.rows[0]) : null;
  },
  async deleteSession(token) {
    await q(`DELETE FROM sessions WHERE token=$1`, [token]);
  },

  async getConnection(userId) {
    const r = await q(`SELECT * FROM connections WHERE user_id=$1`, [userId]);
    return r.rows[0] ? toConnection(r.rows[0]) : null;
  },
  async saveConnection(userId, conn) {
    await q(
      `INSERT INTO connections (user_id, provider, access_token_enc, connected_at, accounts)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (user_id) DO UPDATE SET
         provider=EXCLUDED.provider,
         access_token_enc=EXCLUDED.access_token_enc,
         connected_at=EXCLUDED.connected_at,
         accounts=EXCLUDED.accounts`,
      [userId, conn.provider, conn.accessToken, conn.connectedAt, JSON.stringify(conn.accounts ?? [])]
    );
  },
  async clearConnection(userId) {
    await q(`DELETE FROM connections WHERE user_id=$1`, [userId]);
  },

  async addAudit(a) {
    await q(
      `INSERT INTO audit (id, user_id, created_at, kind, status, target, summary, dry_run, before_state, after_state, applied_at, error)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [
        a.id,
        a.userId,
        a.createdAt,
        a.kind,
        a.status,
        JSON.stringify(a.target),
        a.summary,
        a.dryRun,
        a.before ? JSON.stringify(a.before) : null,
        a.after ? JSON.stringify(a.after) : null,
        a.appliedAt ?? null,
        a.error ?? null,
      ]
    );
  },
  async getAudit(userId) {
    const r = await q(`SELECT * FROM audit WHERE user_id=$1 ORDER BY created_at DESC`, [userId]);
    return r.rows.map(toAudit);
  },
  async getAuditAction(id) {
    const r = await q(`SELECT * FROM audit WHERE id=$1`, [id]);
    return r.rows[0] ? toAudit(r.rows[0]) : null;
  },
  async updateAudit(id, patch) {
    const existing = await this.getAuditAction(id);
    if (!existing) return null;
    const m = { ...existing, ...patch };
    await q(
      `UPDATE audit SET status=$2, before_state=$3, after_state=$4, applied_at=$5, error=$6 WHERE id=$1`,
      [
        id,
        m.status,
        m.before ? JSON.stringify(m.before) : null,
        m.after ? JSON.stringify(m.after) : null,
        m.appliedAt ?? null,
        m.error ?? null,
      ]
    );
    return m;
  },

  async getDemoState(userId) {
    const r = await q(`SELECT state FROM demo_state WHERE user_id=$1`, [userId]);
    return r.rows[0] ? (r.rows[0].state as DemoState) : null;
  },
  async saveDemoState(userId, state) {
    await q(
      `INSERT INTO demo_state (user_id, state) VALUES ($1,$2)
       ON CONFLICT (user_id) DO UPDATE SET state=EXCLUDED.state`,
      [userId, JSON.stringify(state)]
    );
  },
};
