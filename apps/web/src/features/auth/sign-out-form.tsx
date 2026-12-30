"use client";

import { LogOut } from "lucide-react";
import { useActionState } from "react";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { signOut, type AuthState } from "./actions";

export function SignOutForm() {
  const [state, action, pending] = useActionState<AuthState>(signOut, {});
  return <form action={action} className="stack">
    <Button type="submit" variant="outline" disabled={pending}><LogOut size={17} aria-hidden="true" />{pending ? "Mengakhiri sesi…" : "Keluar dari akun"}</Button>
    {state.error && <Notice tone="error">{state.error}</Notice>}
  </form>;
}
