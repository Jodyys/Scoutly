import { Lock, MessageCircle, Send, ShieldCheck, UserRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { SignOutForm } from "@/features/auth/sign-out-form";
import { requireUser } from "@/lib/supabase/server";
import { Notice } from "@/components/notice";
import { getWhatsAppPreferences } from "@/features/whatsapp/data";
import { WhatsAppForm } from "@/features/whatsapp/form";
import { TelegramForm } from "@/features/telegram/form";
import { getTelegramPreferences, telegramDestination } from "@/features/telegram/notifications";

export const metadata: Metadata = { title: "Pengaturan" };

export default async function SettingsPage() {
  const { user, supabase } = await requireUser();
  const [whatsapp, telegram] = await Promise.all([getWhatsAppPreferences(), getTelegramPreferences(supabase, user.id)]);
  return <div className="stack profile-page">
    <header className="page-heading"><h1>Pengaturan</h1><p>Kelola akun dan sesi AutoApply Anda.</p></header>
    <section className="panel form-section settings-section">
      <div className="section-heading"><span className="section-icon"><Send size={19} /></span><div><h2>Telegram</h2><p>Kirim lowongan baru dari Job Inbox ke Telegram jika skornya mencapai batas yang Anda pilih.</p></div></div>
      {telegram ? <TelegramForm {...telegram} configured={Boolean(telegramDestination(user))} /> : <Notice tone="error">Pengaturan Telegram belum dapat dimuat.</Notice>}
    </section>
    <section className="panel form-section settings-section">
      <div className="section-heading"><span className="section-icon"><MessageCircle size={19} /></span><div><h2>WhatsApp</h2><p>Saat aktif, AutoApply menyediakan tombol untuk membuka draf pengingat follow-up. Periksa dan kirim pesan dari WhatsApp.</p></div></div>
      {whatsapp ? <WhatsAppForm {...whatsapp} /> : <Notice tone="error">Pengaturan WhatsApp belum dapat dimuat.</Notice>}
    </section>
    <section className="panel form-section settings-section">
      <div className="section-heading"><span className="section-icon"><UserRound size={19} /></span><div><h2>Akun</h2><p>Informasi login AutoApply Anda.</p></div></div>
      <dl className="account-details"><div><dt>Alamat email</dt><dd>{user.email ?? "Belum tersedia"}</dd></div><div><dt>Verifikasi email</dt><dd>{user.email_confirmed_at ? "Terverifikasi" : "Belum terverifikasi"}</dd></div></dl>
      <Link className={buttonVariants({ variant: "outline", size: "small" })} href="/lupa-password"><Lock size={16} aria-hidden="true" /> Atur ulang kata sandi</Link>
    </section>
    <section className="panel form-section settings-section">
      <div className="section-heading"><span className="section-icon"><ShieldCheck size={19} /></span><div><h2>Privasi dan sesi</h2><p>AutoApply menyimpan informasi profil untuk membantu Anda menyiapkan data lamaran. Hanya akun Anda yang dapat membaca dan memperbarui profil melalui aplikasi.</p></div></div>
      <SignOutForm />
    </section>
  </div>;
}
