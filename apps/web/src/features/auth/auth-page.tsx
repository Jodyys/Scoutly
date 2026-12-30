import { BriefcaseBusiness, Check, PanelTop, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { Notice } from "@/components/notice";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { AuthForm } from "./auth-form";

const copy = {
  login: { title: "Selamat datang kembali", description: "Masuk untuk membuka ruang kerja pencarian kerja Anda." },
  register: { title: "Buat akun AutoApply", description: "Siapkan profil kandidat untuk memulai pencarian kerja Anda." },
  verify: { title: "Verifikasi alamat email", description: "Masukkan kode yang dikirim ke email pendaftaran Anda." },
  request: { title: "Lupa kata sandi?", description: "Kami akan mengirim kode untuk membuat kata sandi baru." },
  reset: { title: "Atur ulang kata sandi", description: "Jika email Anda terdaftar, kami mengirim kode reset. Periksa juga folder spam." },
};

export function AuthPage({ mode, resetDone = false }: { mode: keyof typeof copy; resetDone?: boolean }) {
  const enabled = Boolean(getSupabaseConfig());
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
          {!enabled && <Notice>Supabase belum dikonfigurasi. Hubungkan proyek Supabase untuk mengaktifkan akun.</Notice>}
          {resetDone && <Notice tone="success">Kata sandi diperbarui. Masuk dengan kata sandi baru Anda.</Notice>}
          <AuthForm mode={mode} enabled={enabled} />
          {mode === "verify" && <details className="resend"><summary>Belum menerima kode?</summary><AuthForm mode="resend" enabled={enabled} /></details>}
          <div className="auth-alternate">
            {mode === "login" ? <><span>Belum punya akun?</span> <Link href="/daftar">Daftar</Link><Link className="verify-link" href="/verifikasi">Verifikasi email pendaftaran</Link></> :
              mode === "register" ? <><span>Sudah punya akun?</span> <Link href="/login">Masuk</Link></> :
                mode === "reset" ? <><Link href="/lupa-password">Minta kode baru</Link><span aria-hidden="true"> · </span><Link href="/login">Kembali ke halaman masuk</Link></> :
                  <Link href="/login">Kembali ke halaman masuk</Link>}
          </div>
        </div>
        <footer className="auth-footer"><ShieldCheck size={17} aria-hidden="true" /> Profil Anda bersifat privat.</footer>
      </section>
      <aside className="auth-art" aria-label="Tentang AutoApply">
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
