"use server";

import { redirect } from "next/navigation";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";
import { getPool, pgErrorCode } from "@/lib/db";
import { logEvent } from "@/lib/logger";
import { credentialsSchema, emailSchema, loginSchema } from "./schema";

export type AuthState = { email?: string; error?: string; success?: string };

const unavailable = "Database PostgreSQL belum terhubung (DATABASE_URL belum disetel).";

function readEmail(form: FormData) {
  return String(form.get("email") ?? "").trim().toLowerCase().slice(0, 254);
}

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  const email = readEmail(form);
  const values = loginSchema.safeParse({ email, password: form.get("password") });
  if (!values.success) return { email, error: values.error.issues[0].message };
  const pool = getPool();
  if (!pool) return { email, error: unavailable };

  try {
    const { rows } = await pool.query<{ id: string; password_hash: string }>(
      "select id, password_hash from public.users where email = $1 limit 1",
      [values.data.email],
    );
    const user = rows[0];
    if (!user || !(await verifyPassword(values.data.password, user.password_hash))) {
      return { email, error: "Email atau kata sandi keliru." };
    }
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
  // shortcut: self-hosted personal mode has no SMTP server yet; add token reset when SMTP is configured.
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
