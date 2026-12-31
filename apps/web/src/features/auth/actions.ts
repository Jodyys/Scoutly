"use server";

import { redirect } from "next/navigation";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";
import { getPool, pgErrorCode } from "@/lib/db";
import { logEvent } from "@/lib/logger";
import { credentialsSchema, emailSchema, loginSchema } from "./schema";

export type AuthState = { email?: string; error?: string; success?: string };

const unavailable = "Database PostgreSQL belum terhubung (DATABASE_URL belum disetel).";
const DUMMY_SCRYPT_HASH =
  "scrypt$00000000000000000000000000000000$" +
  "00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000";

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 8;
const loginAttempts = new Map<string, number[]>();

function isLoginRateLimited(key: string): boolean {
  const now = Date.now();
  const recent = (loginAttempts.get(key) ?? []).filter((ts) => now - ts < LOGIN_WINDOW_MS);
  if (recent.length === 0) loginAttempts.delete(key);
  else loginAttempts.set(key, recent);
  return recent.length >= LOGIN_MAX_ATTEMPTS;
}

function recordFailedLogin(key: string) {
  const now = Date.now();
  const recent = (loginAttempts.get(key) ?? []).filter((ts) => now - ts < LOGIN_WINDOW_MS);
  recent.push(now);
  loginAttempts.set(key, recent);
}

function readEmail(form: FormData) {
  return String(form.get("email") ?? "").trim().toLowerCase().slice(0, 254);
}

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  const email = readEmail(form);
  const values = loginSchema.safeParse({ email, password: form.get("password") });
  if (!values.success) return { email, error: values.error.issues[0].message };

  if (isLoginRateLimited(values.data.email)) {
    logEvent("warn", "auth.signin_rate_limited", { email: values.data.email });
    return { email, error: "Terlalu banyak percobaan masuk. Coba lagi dalam 15 menit." };
  }

  const pool = getPool();
  if (!pool) return { email, error: unavailable };

  try {
    const { rows } = await pool.query<{ id: string; password_hash: string }>(
      "select id, password_hash from public.users where email = $1 limit 1",
      [values.data.email],
    );
    const user = rows[0];
    const valid = user
      ? await verifyPassword(values.data.password, user.password_hash)
      : (await verifyPassword(values.data.password, DUMMY_SCRYPT_HASH), false);
    if (!user || !valid) {
      recordFailedLogin(values.data.email);
      return { email, error: "Email atau kata sandi keliru." };
    }
    loginAttempts.delete(values.data.email);
    await createSession(user.id);
    logEvent("info", "auth.signin", { userId: user.id });
  } catch (error) {
    logEvent("error", "auth.signin_failed", { message: String(error) });
    return { email, error: "Belum bisa masuk. Coba lagi dalam beberapa saat." };
  }
  redirect("/dashboard");
}

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  const email = readEmail(form);
  if (process.env.SCOUTLY_DISABLE_REGISTER === "true") {
    logEvent("warn", "auth.signup_blocked", { email });
    return { email, error: "Pendaftaran akun baru dinonaktifkan pada server pribadi ini." };
  }

  const values = credentialsSchema.safeParse({ email, password: form.get("password") });
  if (!values.success) return { email, error: values.error.issues[0].message };
  const pool = getPool();
  if (!pool) return { email, error: unavailable };

  try {
    const passwordHash = await hashPassword(values.data.password);
    const { rows } = await pool.query<{ id: string }>(
      "insert into public.users (email, password_hash) values ($1, $2) returning id",
      [values.data.email, passwordHash],
    );
    await createSession(rows[0].id);
    logEvent("info", "auth.signup", { userId: rows[0].id });
  } catch (error) {
    if (pgErrorCode(error) === "23505") {
      return { email, error: "Email ini sudah terdaftar. Silakan masuk." };
    }
    logEvent("error", "auth.signup_failed", { message: String(error) });
    return { email, error: "Pendaftaran belum berhasil. Coba lagi dalam beberapa saat." };
  }
  redirect("/onboarding");
}

export async function verifyEmail(_: AuthState, form: FormData): Promise<AuthState> {
  const email = readEmail(form);
  return { email, success: "Akun self-hosted langsung aktif saat mendaftar. Silakan masuk." };
}

export async function resendVerification(_: AuthState, form: FormData): Promise<AuthState> {
  const email = readEmail(form);
  if (!emailSchema.safeParse(email).success) return { email, error: "Masukkan alamat email yang valid." };
  return { email, success: "Akun self-hosted tidak memerlukan kode verifikasi email." };
}

export async function requestReset(_: AuthState, form: FormData): Promise<AuthState> {
  const email = readEmail(form);
  if (!emailSchema.safeParse(email).success) return { email, error: "Masukkan alamat email yang valid." };
  return { email, error: "Reset via email belum aktif pada mode self-hosted. Reset password melalui CLI database atau saat login." };
}

export async function resetPassword(_: AuthState, form: FormData): Promise<AuthState> {
  const email = readEmail(form);
  return { email, error: "Reset via email belum aktif pada mode self-hosted." };
}

export async function signOut(): Promise<AuthState> {
  await destroySession();
  redirect("/login");
}
