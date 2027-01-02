import { Cpu, MessageCircle, Send, ShieldCheck, UserRound } from "lucide-react";
import type { Metadata } from "next";
import { LottieAnimation } from "@/components/lottie-animation";
import { SignOutForm } from "@/features/auth/sign-out-form";
import { requireUser } from "@/lib/auth";
import { Notice } from "@/components/notice";
import { getWhatsAppPreferences } from "@/features/whatsapp/data";
import { WhatsAppForm } from "@/features/whatsapp/form";
import { TelegramForm } from "@/features/telegram/form";
import { getTelegramPreferences, telegramDestination } from "@/features/telegram/notifications";
import { getLlmGatewayConfig, sanitizeProviderUrl } from "@/features/llm/gateway";
import { listRecentLlmRequests } from "@/features/llm/matching";
import { GatewayStatusCard } from "@/features/llm/gateway-status-card";

export const metadata: Metadata = { title: "Pengaturan" };

export default async function SettingsPage() {
  const { user } = await requireUser();
  const [whatsapp, telegram, llmRequests] = await Promise.all([
    getWhatsAppPreferences(),
    getTelegramPreferences(user.id),
    listRecentLlmRequests(user.id, 50).catch(() => []),
  ]);
  const llmConfig = getLlmGatewayConfig();
  return <div className="stack profile-page">
    <header className="dash-header">
      <div className="dashboard-hero-row">
        <LottieAnimation preset="pulse" size={46} />
        <div className="dash-header-copy"><h1>Pengaturan</h1><p>Kelola AI Gateway, notifikasi, dan akun.</p></div>
      </div>
    </header>
    <section className="panel form-section settings-section">
      <div className="section-heading"><span className="section-icon"><Cpu size={19} /></span><div><h2>AI Gateway</h2><p>Kuota dan status failover 3 AI Agent aktif.</p></div></div>
      <GatewayStatusCard
        configured={llmConfig.configured}
        providers={(llmConfig.providers ?? []).map((p) => ({
          id: p.id,
          label: p.label,
          model: p.model,
          url: sanitizeProviderUrl(p.baseUrl),
        }))}
        recentRequests={llmRequests}
      />
    </section>
    <section className="panel form-section settings-section">
      <div className="section-heading"><span className="section-icon"><Send size={19} /></span><div><h2>Telegram</h2><p>Kirim lowongan cocok langsung ke Telegram.</p></div></div>
      {telegram ? <TelegramForm {...telegram} configured={Boolean(telegramDestination(user))} /> : <Notice tone="error">Pengaturan Telegram belum dapat dimuat.</Notice>}
    </section>
    <section className="panel form-section settings-section">
      <div className="section-heading"><span className="section-icon"><MessageCircle size={19} /></span><div><h2>WhatsApp</h2><p>Saat aktif, Scoutly menyediakan tombol untuk membuka draf pengingat follow-up. Periksa dan kirim pesan dari WhatsApp.</p></div></div>
      {whatsapp ? <WhatsAppForm {...whatsapp} /> : <Notice tone="error">Pengaturan WhatsApp belum dapat dimuat.</Notice>}
    </section>
    <section className="panel form-section settings-section">
      <div className="section-heading"><span className="section-icon"><UserRound size={19} /></span><div><h2>Akun</h2><p>Informasi login Scoutly Anda.</p></div></div>
      <dl className="account-details"><div><dt>Alamat email</dt><dd>{user.email ?? "Belum tersedia"}</dd></div><div><dt>Status</dt><dd>{user.email_verified_at ? "Aktif" : "Belum aktif"}</dd></div></dl>
    </section>
    <section className="panel form-section settings-section">
      <div className="section-heading"><span className="section-icon"><ShieldCheck size={19} /></span><div><h2>Privasi dan sesi</h2><p>Scoutly menyimpan informasi profil secara privat di PostgreSQL Anda sendiri.</p></div></div>
      <SignOutForm />
    </section>
  </div>;
}
