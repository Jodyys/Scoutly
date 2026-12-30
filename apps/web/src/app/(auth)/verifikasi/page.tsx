import type { Metadata } from "next";
import { AuthPage } from "@/features/auth/auth-page";

export const metadata: Metadata = { title: "Verifikasi email" };

export default function VerifyPage() {
  return <AuthPage mode="verify" />;
}
