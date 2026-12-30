import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getPool } from "./db";

const scryptAsync = promisify(scrypt);
const sessionCookie = "scoutly_session";
const sessionTtlMs = 30 * 24 * 60 * 60 * 1000;

export type SessionUser = {
  id: string;
  email: string;
  email_verified_at: string | null;
};

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  return `scrypt$${salt}$${derived.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [algo, salt, expectedHex] = stored.split("$");
  if (algo !== "scrypt" || !salt || !expectedHex) return false;
  const expected = Buffer.from(expectedHex, "hex");
  const actual = (await scryptAsync(password, salt, expected.length)) as Buffer;
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function createSession(userId: string) {
  const pool = getPool();
  if (!pool) throw new Error("DATABASE_URL is not configured");
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + sessionTtlMs);
  await pool.query(
    "insert into public.sessions (user_id, token_hash, expires_at) values ($1, $2, $3)",
    [userId, hashToken(token), expiresAt.toISOString()],
  );
  const store = await cookies();
  store.set(sessionCookie, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(sessionCookie)?.value;
  if (token) {
    const pool = getPool();
    await pool?.query("delete from public.sessions where token_hash = $1", [hashToken(token)]).catch(() => {});
  }
  store.delete(sessionCookie);
}

export const getSessionUser = cache(async (): Promise<{ user: SessionUser } | null> => {
  const pool = getPool();
  if (!pool) return null;
  const store = await cookies();
  const token = store.get(sessionCookie)?.value;
  if (!token) return null;

  try {
    const { rows } = await pool.query<SessionUser>(
      `select u.id, u.email, u.email_verified_at
       from public.sessions s
       join public.users u on u.id = s.user_id
       where s.token_hash = $1 and s.expires_at > now()
       limit 1`,
      [hashToken(token)],
    );
    return rows[0] ? { user: rows[0] } : null;
  } catch {
    return null;
  }
});

export async function requireUser() {
  const session = await getSessionUser();
  if (!session) redirect("/login");
  return session;
}
