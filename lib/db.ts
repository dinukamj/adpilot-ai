import { jsonBackend } from "./stores/json";
import { pgBackend } from "./stores/pg";
import { encrypt, decrypt } from "./crypto";
import type {
  StoreBackend,
  User,
  Session,
  Connection,
  DemoState,
  AuditAction,
} from "./types";

/**
 * Storage facade. Selects Postgres when DATABASE_URL is set, else the JSON dev
 * fallback. OAuth-token encryption is centralized here so both backends store
 * only ciphertext — the rest of the app deals in plaintext tokens.
 */
const backend: StoreBackend = process.env.DATABASE_URL ? pgBackend : jsonBackend;

export const usingPostgres = !!process.env.DATABASE_URL;

// --- users / sessions (pass-through) ---
export const createUser = (u: User) => backend.createUser(u);
export const getUserByEmail = (email: string) => backend.getUserByEmail(email);
export const getUserById = (id: string) => backend.getUserById(id);
export const updateUser = (id: string, patch: Partial<User>) => backend.updateUser(id, patch);
export const getUserByStripeCustomerId = (cid: string) => backend.getUserByStripeCustomerId(cid);
export const createSession = (s: Session) => backend.createSession(s);
export const getSessionUser = (token: string) => backend.getSessionUser(token);
export const deleteSession = (token: string) => backend.deleteSession(token);

// --- connections (encrypt/decrypt the token here) ---
export async function getConnection(userId: string): Promise<Connection | null> {
  const row = await backend.getConnection(userId);
  if (!row) return null;
  return { ...row, accessToken: safeDecrypt(row.accessToken) };
}
export function saveConnection(userId: string, conn: Connection): Promise<void> {
  return backend.saveConnection(userId, { ...conn, accessToken: encrypt(conn.accessToken) });
}
export const clearConnection = (userId: string) => backend.clearConnection(userId);

// --- audit (pass-through) ---
export const addAudit = (a: AuditAction) => backend.addAudit(a);
export const getAudit = (userId: string) => backend.getAudit(userId);
export const getAuditAction = (id: string) => backend.getAuditAction(id);
export const updateAudit = (id: string, patch: Partial<AuditAction>) =>
  backend.updateAudit(id, patch);

// --- demo state (pass-through) ---
export const getDemoState = (userId: string) => backend.getDemoState(userId);
export const saveDemoState = (userId: string, state: DemoState) =>
  backend.saveDemoState(userId, state);

function safeDecrypt(v: string): string {
  try {
    return decrypt(v);
  } catch {
    // Tolerate legacy/plaintext values (e.g. the "demo" token) so a key change
    // or pre-encryption row doesn't hard-fail reads.
    return v;
  }
}

export type { User, Session, Connection, DemoState, AuditAction, Plan } from "./types";
