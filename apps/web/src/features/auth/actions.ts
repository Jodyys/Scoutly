"use server";

import { redirect } from "next/navigation";
import { createRecoveryClient } from "@/lib/supabase/recovery";
import { createSupabase } from "@/lib/supabase/server";
import { codeSchema, credentialsSchema, emailSchema, loginSchema } from "./schema";

export type AuthState = { email?: string; error?: string; success?: string };

const unavailable = "Layanan akun belum terhubung ke Supabase.";
const expiredCode = "Kode kedaluwarsa atau keliru. Periksa email Anda atau minta kode baru.";

function readEmail(form: FormData) {
  return String(form.get("email") ?? "").trim().toLowerCase().slice(0, 254);
}

function authError(code: string | undefined, fallback: string) {
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit") return "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.";
  if (code === "email_not_confirmed") return "Verifikasi alamat email Anda sebelum masuk.";
  if (code === "weak_password") return "Kata sandi belum memenuhi persyaratan keamanan akun. Coba kata sandi lain.";
  return fallback;
}

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  const email = readEmail(form);
  const values = loginSchema.safeParse({ email, password: form.get("password") });
  if (!values.success) return { email, error: values.error.issues[0].message };
  const supabase = await createSupabase();
  if (!supabase) return { email, error: unavailable };

  const { error } = await supabase.auth.signInWithPassword(values.data);
  if (error) return { email, error: authError(error.code, error.code === "invalid_credentials" ? "Email atau kata sandi keliru." : "Belum bisa masuk. Coba lagi dalam beberapa saat.") };
  redirect("/dashboard");
}

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  const email = readEmail(form);
  const values = credentialsSchema.safeParse({ email, password: form.get("password") });
  if (!values.success) return { email, error: values.error.issues[0].message };
  const supabase = await createSupabase();
  if (!supabase) return { email, error: unavailable };

  const { data, error } = await supabase.auth.signUp(values.data);
  if (error) return { email, error: authError(error.code, error.code === "user_already_exists" ? "Jika email ini sudah terdaftar, masuk atau pulihkan kata sandi." : "Pendaftaran belum berhasil. Coba lagi dalam beberapa saat.") };
  redirect(data.session ? "/onboarding" : "/verifikasi");
}

export async function verifyEmail(_: AuthState, form: FormData): Promise<AuthState> {
  const email = readEmail(form);
  const code = codeSchema.safeParse(String(form.get("code") ?? "").trim());
  if (!emailSchema.safeParse(email).success || !code.success) return { email, error: "Periksa alamat email dan kode verifikasi Anda." };
  const supabase = await createSupabase();
  if (!supabase) return { email, error: unavailable };

  const { error } = await supabase.auth.verifyOtp({ email, token: code.data, type: "email" });
  if (error) return { email, error: authError(error.code, expiredCode) };
  redirect("/onboarding");
}

export async function resendVerification(_: AuthState, form: FormData): Promise<AuthState> {
  const email = readEmail(form);
  if (!emailSchema.safeParse(email).success) return { email, error: "Masukkan alamat email yang valid." };
  const supabase = await createSupabase();
  if (!supabase) return { email, error: unavailable };

  const { error } = await supabase.auth.resend({ email, type: "signup" });
  if (error && error.code !== "user_not_found") return { email, error: authError(error.code, "Kode belum dapat dikirim. Coba lagi dalam beberapa saat.") };
  return { email, success: "Jika verifikasi diperlukan, kode baru akan dikirim. Periksa folder spam juga." };
}

export async function requestReset(_: AuthState, form: FormData): Promise<AuthState> {
  const email = readEmail(form);
  if (!emailSchema.safeParse(email).success) return { email, error: "Masukkan alamat email yang valid." };
  const supabase = await createSupabase();
  if (!supabase) return { email, error: unavailable };

  const { error } = await supabase.auth.resetPasswordForEmail(email);
  if (error && error.code !== "user_not_found") return { email, error: authError(error.code, "Permintaan belum berhasil. Coba lagi dalam beberapa saat.") };
  redirect("/reset-password");
}

export async function resetPassword(_: AuthState, form: FormData): Promise<AuthState> {
  const email = readEmail(form);
  const values = credentialsSchema.safeParse({ email, password: form.get("password") });
  const code = codeSchema.safeParse(String(form.get("code") ?? "").trim());
  if (!values.success) return { email, error: values.error.issues[0].message };
  if (!code.success) return { email, error: code.error.issues[0].message };
  // Verify in a cookie-free client so a recovery session never becomes an app session.
  const recovery = createRecoveryClient();
  if (!recovery) return { email, error: unavailable };
  const { error: verifyError } = await recovery.auth.verifyOtp({ email, token: code.data, type: "recovery" });
  if (verifyError) return { email, error: authError(verifyError.code, expiredCode) };

  const { error } = await recovery.auth.updateUser({ password: values.data.password });
  if (error) {
    await recovery.auth.signOut({ scope: "local" });
    return { email, error: error.code === "same_password" ? "Gunakan kata sandi yang berbeda, lalu minta kode baru." : "Kata sandi belum diperbarui. Minta kode baru dan coba lagi." };
  }

  await recovery.auth.signOut({ scope: "global" });
  const supabase = await createSupabase();
  await supabase?.auth.signOut({ scope: "local" });
  redirect("/login?reset=done");
}

export async function signOut(): Promise<AuthState> {
  const supabase = await createSupabase();
  if (!supabase) redirect("/login");

  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) return { error: "Sesi belum dapat diakhiri. Coba lagi." };
  redirect("/login");
}
