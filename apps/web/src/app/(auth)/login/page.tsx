import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthPage } from "@/features/auth/auth-page";
import { getSessionUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Masuk" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  if (await getSessionUser()) redirect("/dashboard");
  return <AuthPage mode="login" resetDone={(await searchParams).reset === "done"} />;
}
