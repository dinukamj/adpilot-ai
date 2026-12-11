import { promises as fs } from "fs";
import path from "path";
import type {
  StoreBackend,
  User,
  Session,
  Connection,
  DemoState,
  AuditAction,
} from "../types";

/**
 * JSON-file backend — the zero-infra dev fallback used when DATABASE_URL is
 * unset. Same contract as the Postgres backend. Not concurrency-safe; do not
 * use in production.
 */

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "store.json");

type Shape = {
  users: Record<string, User>;
  sessions: Record<string, Session>;
  connections: Record<string, Connection>;
  audit: AuditAction[];
  demo: Record<string, DemoState>;
};

const EMPTY: Shape = { users: {}, sessions: {}, connections: {}, audit: [], demo: {} };

async function read(): Promise<Shape> {
  try {
    return { ...EMPTY, ...JSON.parse(await fs.readFile(DB_FILE, "utf8")) };
  } catch {
    return structuredClone(EMPTY);
  }
}
async function write(s: Shape): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DB_FILE, JSON.stringify(s, null, 2), "utf8");
}

export const jsonBackend: StoreBackend = {
  async createUser(u) {
    const s = await read();
    s.users[u.id] = u;
    await write(s);
  },
  async getUserByEmail(email) {
    const s = await read();
    return Object.values(s.users).find((u) => u.email?.toLowerCase() === email.toLowerCase()) ?? null;
  },
  async getUserById(id) {
    return (await read()).users[id] ?? null;
  },
  async updateUser(id, patch) {
    const s = await read();
    if (s.users[id]) {
      s.users[id] = { ...s.users[id], ...patch };
      await write(s);
    }
  },
  async getUserByStripeCustomerId(customerId) {
    const s = await read();
    return Object.values(s.users).find((u) => u.stripeCustomerId === customerId) ?? null;
  },

  async createSession(sess) {
    const s = await read();
    s.sessions[sess.token] = sess;
    await write(s);
  },
  async getSessionUser(token) {
    const s = await read();
    const sess = s.sessions[token];
    if (!sess) return null;
    if (new Date(sess.expiresAt).getTime() < Date.now()) {
      delete s.sessions[token];
      await write(s);
      return null;
    }
    return s.users[sess.userId] ?? null;
  },
  async deleteSession(token) {
    const s = await read();
    delete s.sessions[token];
    await write(s);
  },

  async getConnection(userId) {
    return (await read()).connections[userId] ?? null;
  },
  async saveConnection(userId, conn) {
    const s = await read();
    s.connections[userId] = conn;
    await write(s);
  },
  async clearConnection(userId) {
    const s = await read();
    delete s.connections[userId];
    await write(s);
  },

  async addAudit(a) {
    const s = await read();
    s.audit.unshift(a);
    await write(s);
  },
  async getAudit(userId) {
    return (await read()).audit.filter((a) => a.userId === userId);
  },
  async getAuditAction(id) {
    return (await read()).audit.find((a) => a.id === id) ?? null;
  },
  async updateAudit(id, patch) {
    const s = await read();
    const idx = s.audit.findIndex((a) => a.id === id);
    if (idx === -1) return null;
    s.audit[idx] = { ...s.audit[idx], ...patch };
    await write(s);
    return s.audit[idx];
  },

  async getDemoState(userId) {
    return (await read()).demo[userId] ?? null;
  },
  async saveDemoState(userId, state) {
    const s = await read();
    s.demo[userId] = state;
    await write(s);
  },
};

export type { User, Session, Connection, DemoState, AuditAction };
