import type { Metadata } from "next";
import { AuthPage } from "@/features/auth/auth-page";

export const metadata: Metadata = { title: "Atur ulang kata sandi" };

export default function ResetPage() {
  return <AuthPage mode="reset" />;
}
