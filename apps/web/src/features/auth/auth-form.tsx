"use client";

import { Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/notice";
import { requestReset, resendVerification, resetPassword, signIn, signUp, verifyEmail, type AuthState } from "./actions";

const forms = {
  login: { action: signIn, submit: "Masuk", password: "current-password", code: false },
  register: { action: signUp, submit: "Buat akun", password: "new-password", code: false },
  verify: { action: verifyEmail, submit: "Verifikasi email", password: null, code: true },
  resend: { action: resendVerification, submit: "Kirim ulang kode", password: null, code: false },
  request: { action: requestReset, submit: "Kirim kode reset", password: null, code: false },
  reset: { action: resetPassword, submit: "Simpan kata sandi", password: "new-password", code: true },
} as const;

export function AuthForm({ mode, enabled }: { mode: keyof typeof forms; enabled: boolean }) {
  const config = forms[mode];
  const [state, action, pending] = useActionState(config.action, {} as AuthState);
  const [visible, setVisible] = useState(false);

  return (
    <form action={action} className="auth-form">
      <div className="field">
        <label htmlFor={`${mode}-email`}>Alamat email</label>
        <div className="input-icon"><Mail aria-hidden="true" size={18} /><input id={`${mode}-email`} name="email" type="email" autoComplete="email" placeholder="nama@email.com" defaultValue={state.email} required maxLength={254} /></div>
      </div>
      {config.code && <div className="field"><label htmlFor={`${mode}-code`}>Kode dari email</label><input id={`${mode}-code`} name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" required maxLength={10} /></div>}
      {config.password && (
        <div className="field">
          <div className="label-row"><label htmlFor={`${mode}-password`}>Kata sandi{mode === "reset" ? " baru" : ""}</label>{mode === "login" && <Link href="/lupa-password">Lupa kata sandi?</Link>}</div>
          <div className="input-icon password-input"><LockKeyhole aria-hidden="true" size={18} /><input id={`${mode}-password`} name="password" type={visible ? "text" : "password"} autoComplete={config.password} placeholder={mode === "login" ? "Masukkan kata sandi" : "Minimal 8 karakter"} required minLength={mode === "login" ? undefined : 8} maxLength={72} /><button type="button" className="password-toggle" onClick={() => setVisible(!visible)} aria-label={visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}>{visible ? <EyeOff size={19} /> : <Eye size={19} />}</button></div>
        </div>
      )}
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.success && <Notice tone="success">{state.success}</Notice>}
      <Button type="submit" disabled={!enabled || pending} className="auth-submit">{pending ? "Memproses…" : config.submit}</Button>
    </form>
  );
}
