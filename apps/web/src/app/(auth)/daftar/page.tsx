import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthPage } from "@/features/auth/auth-page";
import { getSessionUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Daftar" };

export default async function RegisterPage() {
  if (await getSessionUser()) redirect("/dashboard");
  return <AuthPage mode="register" />;
}
