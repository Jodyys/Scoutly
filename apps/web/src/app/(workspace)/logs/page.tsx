import { Radar } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { LottieAnimation } from "@/components/lottie-animation";
import { buttonVariants } from "@/components/ui/button";
import { formatActivityDate } from "@/features/applications/data";
import { ClearLogsButton } from "@/features/observability/clear-logs-button";
import { getObservabilityLogs } from "@/features/observability/data";
import { requireUser } from "@/lib/auth";
import { getLocale } from "@/lib/i18n";

export const metadata: Metadata = { title: "Log" };

export default async function LogsPage() {
  const [{ user }, locale] = await Promise.all([requireUser(), getLocale()]);
  const { systemEvents, llmRequests, telegramEvents } = await getObservabilityLogs(user.id);
  const en = locale === "en";
  const hasAnyLogs = systemEvents.length > 0 || llmRequests.length > 0 || telegramEvents.length > 0;

  return (
    <div className="stack profile-page">
      <header className="dash-header">
        <div className="dashboard-hero-row">
          <LottieAnimation preset="pulse" size={46} />
          <div className="dash-header-copy">
            <h1>{en ? "Logs" : "Log"}</h1>
            <p>{en ? "History of source scans, AI calls, and Telegram bot events." : "Riwayat scan sumber, panggilan AI, dan bot Telegram."}</p>
          </div>
        </div>
        <div className="dash-header-actions">
          {hasAnyLogs && (
            <ClearLogsButton
              target="all"
              label={en ? "Clear All Logs" : "Hapus Semua Log"}
              pendingLabel={en ? "Clearing…" : "Menghapus…"}
              confirmMessage={en ? "Clear all system, LLM, and Telegram logs?" : "Hapus semua riwayat log sistem, LLM, dan Telegram?"}
            />
          )}
          <Link href="/sumber" className={buttonVariants({ variant: "outline", size: "small" })}>
            <Radar size={14} aria-hidden="true" /> {en ? "Manage Sources" : "Kelola Sumber"}
          </Link>
        </div>
      </header>

      <section className="panel dash-card">
        <header className="dash-card-header">
          <div>
            <h2>{en ? "System & Collector Events" : "Event Sistem & Collector"}</h2>
            <p>{en ? "Latest 25 scan and system events." : "25 event scan dan sistem terbaru."}</p>
          </div>
          {systemEvents.length > 0 && (
            <ClearLogsButton target="system" label={en ? "Clear" : "Hapus Log"} pendingLabel={en ? "Clearing…" : "Menghapus…"} />
          )}
        </header>
        <div className="dash-card-body">
          {systemEvents.length ? (
            <ul className="dash-list">
              {systemEvents.map((ev) => (
                <li key={ev.id}>
                  <div className="dash-list-main">
                    <div className="log-row-title">
                      <span className={`badge ${ev.level === "error" ? "badge-err" : ev.level === "info" ? "badge-ok" : ""}`}>{ev.level.toUpperCase()}</span>
                      <strong>{ev.source} · {ev.event_type}</strong>
                    </div>
                    <p>{ev.message}</p>
                  </div>
                  <time dateTime={ev.created_at}>{formatActivityDate(ev.created_at)}</time>
                </li>
              ))}
            </ul>
          ) : (
            <p className="dash-empty">{en ? "No system or collector events recorded yet." : "Belum ada event sistem atau collector tercatat."}</p>
          )}
        </div>
      </section>

      <section className="panel dash-card">
        <header className="dash-card-header">
          <div>
            <h2>{en ? "LLM Gateway Requests" : "Permintaan LLM Gateway"}</h2>
            <p>{en ? "Metadata only — no private CV text or secrets stored." : "Hanya metadata — tanpa isi CV privat atau rahasia."}</p>
          </div>
          {llmRequests.length > 0 && (
            <ClearLogsButton target="llm" label={en ? "Clear" : "Hapus Log"} pendingLabel={en ? "Clearing…" : "Menghapus…"} />
          )}
        </header>
        <div className="dash-card-body">
          {llmRequests.length ? (
            <ul className="dash-list">
              {llmRequests.map((req) => (
                <li key={req.id}>
                  <div className="dash-list-main">
                    <div className="log-row-title">
                      <span className={`badge ${req.status === "error" ? "badge-err" : "badge-ok"}`}>{req.status.toUpperCase()}</span>
                      <strong>{req.task_type} · {req.model}</strong>
                    </div>
                    <p>{req.latency_ms}ms{req.error_message ? ` · ${req.error_message}` : ""}</p>
                  </div>
                  <time dateTime={req.created_at}>{formatActivityDate(req.created_at)}</time>
                </li>
              ))}
            </ul>
          ) : (
            <p className="dash-empty">{en ? "No LLM requests recorded yet." : "Belum ada permintaan LLM tercatat."}</p>
          )}
        </div>
      </section>

      <section className="panel dash-card">
        <header className="dash-card-header">
          <div>
            <h2>{en ? "Telegram Bot Events" : "Event Bot Telegram"}</h2>
            <p>{en ? "Commands and inline button callbacks received by webhook." : "Perintah dan aksi tombol inline yang diterima webhook."}</p>
          </div>
          {telegramEvents.length > 0 && (
            <ClearLogsButton target="telegram" label={en ? "Clear" : "Hapus Log"} pendingLabel={en ? "Clearing…" : "Menghapus…"} />
          )}
        </header>
        <div className="dash-card-body">
          {telegramEvents.length ? (
            <ul className="dash-list">
              {telegramEvents.map((ev) => (
                <li key={ev.id}>
                  <div className="dash-list-main">
                    <div className="log-row-title">
                      <span className={`badge ${ev.status === "error" ? "badge-err" : "badge-ok"}`}>{ev.status.toUpperCase()}</span>
                      <strong>{ev.event_type} · {ev.command_or_action || "—"}</strong>
                    </div>
                  </div>
                  <time dateTime={ev.created_at}>{formatActivityDate(ev.created_at)}</time>
                </li>
              ))}
            </ul>
          ) : (
            <p className="dash-empty">{en ? "No Telegram webhook events recorded yet." : "Belum ada event webhook Telegram tercatat."}</p>
          )}
        </div>
      </section>
    </div>
  );
}
