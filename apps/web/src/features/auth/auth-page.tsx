import { BriefcaseBusiness, Check, PanelTop, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { Notice } from "@/components/notice";
import { isDatabaseConfigured } from "@/lib/env";
import { AuthForm } from "./auth-form";

const copy = {
  login: { title: "Selamat datang kembali", description: "Masuk untuk membuka ruang kerja Scoutly Anda." },
  register: { title: "Buat akun Scoutly", description: "Siapkan profil kandidat untuk memulai pencarian kerja Anda." },
  verify: { title: "Verifikasi alamat email", description: "Akun self-hosted aktif langsung setelah pendaftaran." },
  request: { title: "Lupa kata sandi?", description: "Atur ulang kata sandi akun Anda." },
  reset: { title: "Atur ulang kata sandi", description: "Buat kata sandi baru untuk akun Anda." },
};

export function AuthPage({ mode, resetDone = false }: { mode: keyof typeof copy; resetDone?: boolean }) {
  const enabled = isDatabaseConfigured();
  const { title, description } = copy[mode];

  return (
    <main className="auth-layout" id="utama">
      <section className="auth-content" aria-labelledby="auth-title">
        <header className="auth-header"><Brand /></header>
        <div className="auth-body">
          <div className="auth-heading">
            <h1 id="auth-title">{title}</h1>
            <p>{description}</p>
          </div>
          {!enabled && <Notice>PostgreSQL belum dikonfigurasi. Setel <code>DATABASE_URL</code> untuk mengaktifkan akun.</Notice>}
          {resetDone && <Notice tone="success">Kata sandi diperbarui. Masuk dengan kata sandi baru Anda.</Notice>}
          <AuthForm mode={mode} enabled={enabled} />
          <div className="auth-alternate">
            {mode === "login" ? <><span>Belum punya akun?</span> <Link href="/daftar">Daftar</Link></> :
              mode === "register" ? <><span>Sudah punya akun?</span> <Link href="/login">Masuk</Link></> :
                <Link href="/login">Kembali ke halaman masuk</Link>}
          </div>
        </div>
        <footer className="auth-footer"><ShieldCheck size={17} aria-hidden="true" /> Profil Anda bersifat privat.</footer>
      </section>
      <aside className="auth-art" aria-label="Tentang Scoutly">
        <div className="art-grid" aria-hidden="true" />
        <div className="art-visual" aria-hidden="true">
          <div className="art-orbit orbit-outer" /><div className="art-orbit orbit-inner" />
          <div className="art-document">
            <div className="art-document-top"><div className="art-person"><span /><span /></div><div className="art-lines art-lines-head"><i /><i /></div></div>
            <div className="art-lines"><i /><i /><i /></div>
            <div className="art-tags"><b /><b /><b /></div>
          </div>
          <span className="art-float art-briefcase"><BriefcaseBusiness size={32} /></span>
          <span className="art-float art-check"><Check size={29} strokeWidth={2.6} /></span>
          <span className="art-float art-window"><PanelTop size={23} /></span>
        </div>
        <div className="art-copy"><h2>Persiapkan langkah berikutnya.</h2><p>Susun pengalaman, pendidikan, dan keterampilan Anda dalam satu profil kandidat.</p></div>
      </aside>
    </main>
  );
}
