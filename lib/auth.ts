import { cookies } from "next/headers";
import { randomUUID, randomBytes } from "crypto";
import {
  createUser,
  createSession,
  getSessionUser,
  deleteSession,
} from "./db";
import type { User } from "./types";

const COOKIE = "adpilot_session";
const SESSION_DAYS = 30;

/** Current authenticated user (real or guest), or null. */
export async function getUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  return getSessionUser(token);
}

/** Current user id (real or guest), or null. */
export async function getUserId(): Promise<string | null> {
  return (await getUser())?.id ?? null;
}

/** Issue a session for a user and set the cookie. */
export async function startSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString();
  await createSession({ token, userId, expiresAt });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

/** Return the current user id, creating a throwaway guest if none exists.
 *  Powers the "try the demo, no signup" flow. */
export async function getOrCreateGuestUserId(): Promise<string> {
  const existing = await getUserId();
  if (existing) return existing;
  const user: User = {
    id: randomUUID(),
    email: null,
    passwordHash: null,
    isGuest: true,
    createdAt: new Date().toISOString(),
    plan: "free",
  };
  await createUser(user);
  await startSession(user.id);
  return user.id;
}

export async function logout(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await deleteSession(token);
  jar.delete(COOKIE);
}
