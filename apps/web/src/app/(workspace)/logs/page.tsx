import { Activity, Bot, Cpu, Radar } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { formatActivityDate } from "@/features/applications/data";
import { ClearLogsButton } from "@/features/observability/clear-logs-button";
import { getObservabilityLogs } from "@/features/observability/data";
import { requireUser } from "@/lib/auth";
import { getLocale } from "@/lib/i18n";

export const metadata: Metadata = { title: "Logs & Activity" };

export default async function LogsPage() {
  const [{ user }, locale] = await Promise.all([requireUser(), getLocale()]);
  const { systemEvents, llmRequests, telegramEvents } = await getObservabilityLogs(user.id);
  const en = locale === "en";
  const hasAnyLogs = systemEvents.length > 0 || llmRequests.length > 0 || telegramEvents.length > 0;

  return (
    <div className="stack profile-page">
      <header className="page-heading job-page-heading">
        <div>
          <h1>{en ? "Logs & Activity" : "Log & Aktivitas"}</h1>
          <p>{en ? "Audit history of source scans, LLM gateway calls, and Telegram bot interactions." : "Riwayat scan sumber lowongan, permintaan LLM Gateway, dan aktivitas bot Telegram."}</p>
        </div>
        <div className="resume-actions">
          {hasAnyLogs && (
            <ClearLogsButton
              target="all"
              label={en ? "Clear All Logs" : "Hapus Semua Log"}
              pendingLabel={en ? "Clearing…" : "Menghapus…"}
              confirmMessage={en ? "Clear all system, LLM, and Telegram logs?" : "Hapus semua riwayat log sistem, LLM, dan Telegram?"}
            />
          )}
          <Link href="/sumber" className={buttonVariants({ variant: "outline", size: "small" })}>
            <Radar size={16} aria-hidden="true" /> {en ? "Manage Sources" : "Kelola Sumber"}
          </Link>
        </div>
      </header>

      <section className="panel form-section stack">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", flexWrap: "wrap" }}>
          <div className="section-heading" style={{ marginBottom: 0 }}>
            <span className="section-icon"><Activity size={19} aria-hidden="true" /></span>
            <div>
              <h2>{en ? "System & Collector Events" : "Event Sistem & Collector"}</h2>
              <p>{en ? "Latest 25 scan and system events." : "25 event scan dan sistem terbaru."}</p>
            </div>
          </div>
          {systemEvents.length > 0 && (
            <ClearLogsButton target="system" label={en ? "Clear" : "Hapus Log"} pendingLabel={en ? "Clearing…" : "Menghapus…"} />
          )}
        </div>
        {systemEvents.length ? (
          <ul className="job-dashboard-recent">
            {systemEvents.map((ev) => (
              <li key={ev.id}>
                <div>
                  <strong>[{ev.level.toUpperCase()}] {ev.source} · {ev.event_type}</strong>
                  <p>{ev.message}</p>
                </div>
                <time dateTime={ev.created_at}>{formatActivityDate(ev.created_at)}</time>
              </li>
            ))}
          </ul>
        ) : (
          <p className="field-hint">{en ? "No system or collector events recorded yet." : "Belum ada event sistem atau collector tercatat."}</p>
        )}
      </section>

      <section className="panel form-section stack">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", flexWrap: "wrap" }}>
          <div className="section-heading" style={{ marginBottom: 0 }}>
            <span className="section-icon"><Cpu size={19} aria-hidden="true" /></span>
            <div>
              <h2>{en ? "LLM Gateway Requests" : "Permintaan LLM Gateway"}</h2>
              <p>{en ? "Metadata only — no private CV text or secrets stored." : "Hanya metadata — tanpa isi CV privat atau rahasia."}</p>
            </div>
          </div>
          {llmRequests.length > 0 && (
            <ClearLogsButton target="llm" label={en ? "Clear" : "Hapus Log"} pendingLabel={en ? "Clearing…" : "Menghapus…"} />
          )}
        </div>
        {llmRequests.length ? (
          <ul className="job-dashboard-recent">
            {llmRequests.map((req) => (
              <li key={req.id}>
                <div>
                  <strong>{req.task_type} · {req.model}</strong>
                  <p>{req.status.toUpperCase()} · {req.latency_ms}ms{req.error_message ? ` · ${req.error_message}` : ""}</p>
                </div>
                <time dateTime={req.created_at}>{formatActivityDate(req.created_at)}</time>
              </li>
            ))}
          </ul>
        ) : (
          <p className="field-hint">{en ? "No LLM requests recorded yet." : "Belum ada permintaan LLM tercatat."}</p>
        )}
      </section>

      <section className="panel form-section stack">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", flexWrap: "wrap" }}>
          <div className="section-heading" style={{ marginBottom: 0 }}>
            <span className="section-icon"><Bot size={19} aria-hidden="true" /></span>
            <div>
              <h2>{en ? "Telegram Bot Events" : "Event Bot Telegram"}</h2>
              <p>{en ? "Commands and inline button callbacks received by webhook." : "Perintah dan aksi tombol inline yang diterima webhook."}</p>
            </div>
          </div>
          {telegramEvents.length > 0 && (
            <ClearLogsButton target="telegram" label={en ? "Clear" : "Hapus Log"} pendingLabel={en ? "Clearing…" : "Menghapus…"} />
          )}
        </div>
        {telegramEvents.length ? (
          <ul className="job-dashboard-recent">
            {telegramEvents.map((ev) => (
              <li key={ev.id}>
                <div>
                  <strong>{ev.event_type} · {ev.command_or_action || "—"}</strong>
                  <p>{ev.status.toUpperCase()}</p>
                </div>
                <time dateTime={ev.created_at}>{formatActivityDate(ev.created_at)}</time>
              </li>
            ))}
          </ul>
        ) : (
          <p className="field-hint">{en ? "No Telegram webhook events recorded yet." : "Belum ada event webhook Telegram tercatat."}</p>
        )}
      </section>
    </div>
  );
}
