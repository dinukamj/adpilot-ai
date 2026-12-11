import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { getUserByEmail, createUser } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { startSession } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const { email, password } = await req.json().catch(() => ({}));
  if (typeof email !== "string" || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return NextResponse.json({ error: "Enter a valid email." }, { status: 400 });
  }
  if (typeof password !== "string" || password.length < 8) {
    return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });
  }
  if (await getUserByEmail(email)) {
    return NextResponse.json({ error: "An account with that email already exists." }, { status: 409 });
  }

  const passwordHash = await hashPassword(password);
  const id = randomUUID();
  await createUser({
    id,
    email: email.toLowerCase(),
    passwordHash,
    isGuest: false,
    createdAt: new Date().toISOString(),
    plan: "free",
  });
  await startSession(id);
  return NextResponse.json({ ok: true });
}
