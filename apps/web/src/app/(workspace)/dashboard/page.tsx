import { Activity, ArrowUpRight, Check, Circle, Radar, SlidersHorizontal, UserRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { LottieAnimation } from "@/components/lottie-animation";
import { StaggerGroup, StaggerItem } from "@/components/motion-shell";
import { Notice } from "@/components/notice";
import { RetryButton } from "@/components/retry-button";
import { buttonVariants } from "@/components/ui/button";
import { applicationDashboard, formatActivityDate } from "@/features/applications/data";
import { statuses } from "@/features/applications/schema";
import { jobDashboard } from "@/features/jobs/data";
import { formatJobDate, jobTitle } from "@/features/jobs/format";
import { AddJobLink } from "@/features/jobs/job-list";
import { matchDashboardCount } from "@/features/matching/data";
import { getHunterDashboardSummary } from "@/features/observability/data";
import { getWhatsAppPreferences } from "@/features/whatsapp/data";
import { followupWhatsAppLink } from "@/features/whatsapp/links";
import { getCandidateProfile } from "@/features/profile/data";
import { splitList } from "@/features/profile/schema";
import { requireUser } from "@/lib/auth";
import { getLocale } from "@/lib/i18n";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const [{ user }, locale] = await Promise.all([requireUser(), getLocale()]);
  const en = locale === "en";
  const [result, jobs, matches, tracker, whatsapp, hunter] = await Promise.all([
    getCandidateProfile(),
    jobDashboard(),
    matchDashboardCount(),
    applicationDashboard(),
    getWhatsAppPreferences(),
    getHunterDashboardSummary(user.id),
  ]);
  if ("error" in result) {
    return (
      <div className="stack">
        <h1>Dashboard</h1>
        <Notice tone="error">{en ? "Unable to load profile summary." : "Ringkasan profil belum dapat dimuat."}</Notice>
        <RetryButton />
      </div>
    );
  }

  const { profile } = result;
  const sections = [
    { label: en ? "Basic information" : "Informasi dasar", done: Boolean(profile) },
    { label: en ? "Education" : "Pendidikan", done: Boolean(profile?.educations.length) },
    { label: en ? "Work experience" : "Pengalaman kerja", done: Boolean(profile?.experiences.length) },
    { label: en ? "Skills & more" : "Keterampilan & lainnya", done: Boolean(profile?.skills || profile?.languages || profile?.certifications) },
  ];
  const filled = sections.filter((section) => section.done).length;
  const skillCount = splitList(profile?.skills ?? "").length;

  const hunterStateLabel = !hunter
    ? "—"
    : hunter.state === "running"
      ? (en ? "Running" : "Aktif")
      : hunter.state === "error"
        ? (en ? "Attention" : "Ada Error")
        : (en ? "Paused" : "Dijeda");

  const hunterDotTone = !hunter
    ? "idle"
    : hunter.state === "running"
      ? "ok"
      : hunter.state === "error"
        ? "err"
        : "idle";

  return (
    <StaggerGroup className="stack dashboard">
      <StaggerItem>
        <header className="dash-header">
          <div className="dashboard-hero-row">
            <LottieAnimation preset="radar" size={52} />
            <div className="dash-header-copy">
              <h1>{profile ? `${en ? "Hello" : "Halo"}, ${profile.fullName}!` : "Dashboard"}</h1>
              <p>
                {profile
                  ? (en ? "Hope you find some great jobs today." : "Semoga ketemu lowongan terbaik hari ini.")
                  : (en ? "Complete your profile so AI matching stays accurate." : "Lengkapi profil agar skor AI dan lamaran akurat.")}
              </p>
            </div>
          </div>
          <div className="dash-header-actions">
            <Link href={profile ? "/profil" : "/onboarding"} className={buttonVariants({ variant: profile ? "outline" : "default", size: "small" })}>
              <UserRound size={14} aria-hidden="true" />
              {profile ? (en ? "Profile" : "Profil") : (en ? "Complete profile" : "Isi profil")}
            </Link>
            <Link href="/sumber" className={buttonVariants({ variant: "outline", size: "small" })}>
              <Radar size={14} aria-hidden="true" />
              {en ? "Sources" : "Sumber"}
            </Link>
            <Link href="/logs" className={buttonVariants({ variant: "ghost", size: "small" })}>
              <Activity size={14} aria-hidden="true" />
              {en ? "Logs" : "Log"}
            </Link>
          </div>
        </header>
      </StaggerItem>

      <StaggerItem>
        <div className="search-pill-bar">
          <form action="/lowongan" method="get" className="search-pill-form" role="search">
            <input
              type="search"
              name="q"
              placeholder={en ? "Search job, titles, company..." : "Cari posisi, perusahaan, skill..."}
              aria-label={en ? "Search jobs" : "Cari lowongan"}
            />
            <button type="submit">{en ? "Search" : "Cari"}</button>
          </form>
          <Link
            href="/preferensi"
            className="search-filter-circle"
            aria-label={en ? "Job preferences & filter" : "Preferensi & filter"}
            title={en ? "Preferences" : "Preferensi"}
          >
            <SlidersHorizontal size={18} aria-hidden="true" />
          </Link>
        </div>
      </StaggerItem>

      {hunter && (
        <StaggerItem>
          <section className="panel kpi-strip" aria-label={en ? "Job Hunter & System Health" : "Status Job Hunter & Sistem"}>
          <div className="kpi-cell">
            <span className="kpi-label">{en ? "Hunter State" : "Status Hunter"}</span>
            <strong className="kpi-value kpi-value-status">
              <span className={`status-dot status-dot-${hunterDotTone}`} aria-hidden="true" />
              {hunterStateLabel}
            </strong>
            <span className="kpi-sub">{en ? `${hunter.enabledSources}/${hunter.totalSources} active sources` : `${hunter.enabledSources}/${hunter.totalSources} sumber aktif`}</span>
          </div>
          <div className="kpi-cell">
            <span className="kpi-label">{en ? "Discovered Today" : "Ditemukan Hari Ini"}</span>
            <strong className="kpi-value">{hunter.jobsToday.toLocaleString("id-ID")}</strong>
            <span className="kpi-sub">{hunter.lastScanAt ? `${en ? "Last scan" : "Scan"}: ${formatActivityDate(hunter.lastScanAt)}` : (en ? "No scan yet" : "Belum ada scan")}</span>
          </div>
          <div className="kpi-cell">
            <span className="kpi-label">{en ? "Best AI Match" : "Skor AI Terbaik"}</span>
            <strong className="kpi-value kpi-value-accent">{hunter.bestAiScore !== null ? `${hunter.bestAiScore}%` : "—"}</strong>
            <span className="kpi-sub">{en ? `${hunter.aiEvaluatedCount} jobs evaluated` : `${hunter.aiEvaluatedCount} lowongan dievaluasi`}</span>
          </div>
          <div className="kpi-cell">
            <span className="kpi-label">{en ? "LLM & Telegram" : "LLM & Telegram"}</span>
            <strong className="kpi-value">{hunter.llmCalls24h}</strong>
            <span className="kpi-sub">{en ? "Calls (24h)" : "Panggilan (24j)"} · Telegram {hunter.telegramEnabled ? "ON" : "OFF"}</span>
          </div>
          </section>
        </StaggerItem>
      )}

      {jobs && jobs.recent[0] && (
        <StaggerItem>
          <section className="featured-spotlight" aria-label={en ? "Featured Job" : "Lowongan Unggulan"}>
            <div className="featured-spotlight-main">
              <span className="featured-eyebrow">
                {en ? "Top Pick · Latest Discovery" : "Pilihan Utama · Terbaru"}
              </span>
              <h2>{jobTitle(jobs.recent[0].title)}</h2>
              <p>{[jobs.recent[0].company, jobs.recent[0].location].filter(Boolean).join(" · ") || jobs.recent[0].source_name}</p>
              <div className="featured-pills">
                <span>{jobs.recent[0].source_name}</span>
                <span>{formatJobDate(jobs.recent[0].date_found)}</span>
                {hunter?.bestAiScore !== null && hunter?.bestAiScore !== undefined && (
                  <span>AI {hunter.bestAiScore}%</span>
                )}
              </div>
            </div>
            <Link href={`/lowongan/${jobs.recent[0].id}`} className="featured-cta">
              {en ? "View Job" : "Lihat Lowongan"}
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </section>
        </StaggerItem>
      )}

      <div className="dash-split">
        <div className="dash-main-col">
          <section className="panel dash-card" aria-labelledby="job-dashboard-title">
            <header className="dash-card-header">
              <div>
                <h2 id="job-dashboard-title">{en ? "Job Pipeline" : "Lowongan Anda"}</h2>
                <p>{en ? "Recently discovered and saved opportunities." : "Lowongan terbaru yang ditemukan dan disimpan."}</p>
              </div>
              <div className="dash-card-actions">
                <AddJobLink />
                <Link className="dash-inline-link" href="/lowongan">
                  {en ? "All jobs" : "Semua"}
                  <ArrowUpRight size={14} aria-hidden="true" />
                </Link>
              </div>
            </header>
            {jobs ? (
              <>
                <div className="inline-metrics inline-metrics-3">
                  <div className="inline-metric">
                    <span>{en ? "Saved Jobs" : "Tersimpan"}</span>
                    <strong data-testid="job-total">{jobs.total.toLocaleString("id-ID")}</strong>
                  </div>
                  <div className="inline-metric">
                    <span>{en ? "Bookmarked" : "Ditandai"}</span>
                    <strong data-testid="job-saved">{jobs.saved.toLocaleString("id-ID")}</strong>
                  </div>
                  <div className="inline-metric">
                    <span>{en ? "Matches 70%+" : "Cocok 70%+"}</span>
                    <strong data-testid="job-matches" className="metric-accent">{matches === null ? "—" : matches.toLocaleString("id-ID")}</strong>
                  </div>
                </div>
                <div className="dash-card-body">
                  {jobs.recent.length ? (
                    <ul className="dash-list">
                      {jobs.recent.map((job) => (
                        <li key={job.id}>
                          <div className="dash-list-main">
                            <Link href={`/lowongan/${job.id}`}>{jobTitle(job.title)}</Link>
                            <p>{[job.company, job.location].filter(Boolean).join(" · ") || job.source_name}</p>
                          </div>
                          <time dateTime={job.date_found}>{formatJobDate(job.date_found)}</time>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="dash-empty">{en ? "Newly discovered or added jobs will appear here." : "Lowongan yang baru Anda tambahkan akan muncul di sini."}</p>
                  )}
                </div>
              </>
            ) : (
              <div className="dash-card-body stack">
                <Notice tone="error">{en ? "Unable to load job summary." : "Ringkasan lowongan belum dapat dimuat."}</Notice>
                <RetryButton />
              </div>
            )}
          </section>

          <section className="panel dash-card" aria-labelledby="tracker-dashboard-title">
            <header className="dash-card-header">
              <div>
                <h2 id="tracker-dashboard-title">{en ? "Applications" : "Lamaran Anda"}</h2>
                <p>{en ? "Pipeline stages and recent status changes." : "Tahapan lamaran dan perubahan status terbaru."}</p>
              </div>
              <Link href="/lamaran" className="dash-inline-link">
                {en ? "Open tracker" : "Buka tracker"}
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            </header>
            {tracker ? (
              <>
                <div className="inline-metrics inline-metrics-4">
                  {([
                    ["ready", en ? "Ready" : "Siap"],
                    ["applied", en ? "Submitted" : "Terkirim"],
                    ["interview", en ? "Interview" : "Wawancara"],
                    ["offers", en ? "Offers" : "Penawaran"],
                  ] as const).map(([key, label]) => (
                    <div className="inline-metric" key={key}>
                      <span>{label}</span>
                      <strong data-testid={`tracker-${key}`}>{tracker[key].toLocaleString("id-ID")}</strong>
                    </div>
                  ))}
                </div>
                <div className="dash-card-body">
                  {tracker.recent.length ? (
                    <ul className="dash-list">
                      {tracker.recent.map((entry) => (
                        <li key={entry.id}>
                          <div className="dash-list-main">
                            <Link href={`/lamaran/${entry.application_id}`}>{jobTitle(entry.title)}</Link>
                            <p>{statuses[entry.new_status]}</p>
                          </div>
                          <time dateTime={entry.created_at}>{formatActivityDate(entry.created_at)}</time>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="dash-empty">{en ? "Application status updates will appear here." : "Perubahan status lamaran akan muncul di sini."}</p>
                  )}
                </div>
              </>
            ) : (
              <div className="dash-card-body stack">
                <Notice tone="error">{en ? "Unable to load application summary." : "Ringkasan lamaran belum dapat dimuat."}</Notice>
                <RetryButton />
              </div>
            )}
          </section>
        </div>

        <aside className="dash-side-col">
          <section className="panel dash-card" aria-labelledby="followups-title">
            <header className="dash-card-header">
              <div>
                <h2 id="followups-title">{en ? "Follow-ups (7d)" : "Follow-up (7 hari)"}</h2>
                <p>{en ? "Upcoming and overdue reminders." : "Jadwal follow-up terdekat & terlewat."}</p>
              </div>
            </header>
            <div className="dash-card-body">
              {tracker && tracker.followups.length ? (
                <ul className="dash-list">
                  {tracker.followups.map((entry) => (
                    <li key={entry.id}>
                      <div className="dash-list-main">
                        <Link href={`/lamaran/${entry.id}`}>{jobTitle(entry.title)}</Link>
                        {entry.company && <p>{entry.company}</p>}
                        {whatsapp?.enabled && whatsapp.phone && (
                          <a
                            href={followupWhatsAppLink(whatsapp.phone, entry.title, entry.company, entry.follow_up_at)}
                            target="_blank"
                            rel="noreferrer"
                            className="dash-wa-link"
                          >
                            {en ? "Open WhatsApp draft" : "Buka draf WhatsApp"}
                          </a>
                        )}
                      </div>
                      <time dateTime={entry.follow_up_at}>{formatJobDate(entry.follow_up_at)}</time>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="dash-empty">{en ? "No follow-ups due in this window." : "Belum ada follow-up dalam 7 hari ini."}</p>
              )}
            </div>
          </section>

          <section className="panel dash-card" aria-labelledby="readiness-title">
            <header className="dash-card-header">
              <div>
                <h2 id="readiness-title">{en ? "Candidate Readiness" : "Kesiapan Profil"}</h2>
                <p>{en ? "Used for AI scoring & CV tailoring." : "Dipakai untuk skor AI & draf lamaran."}</p>
              </div>
              <span className="dash-ratio">{filled}/{sections.length}</span>
            </header>
            <div className="dash-card-body stack">
              <progress className="dash-progress" value={filled} max={sections.length} aria-label="Profile completeness" />
              <div className="inline-metrics inline-metrics-3 inline-metrics-boxed" aria-label="Ringkasan profil">
                <div className="inline-metric">
                  <span>{en ? "Education" : "Pendidikan"}</span>
                  <strong>{(profile?.educations.length ?? 0).toLocaleString("id-ID")}</strong>
                </div>
                <div className="inline-metric">
                  <span>{en ? "Experience" : "Pengalaman"}</span>
                  <strong>{(profile?.experiences.length ?? 0).toLocaleString("id-ID")}</strong>
                </div>
                <div className="inline-metric">
                  <span>{en ? "Skills" : "Skill"}</span>
                  <strong>{skillCount.toLocaleString("id-ID")}</strong>
                </div>
              </div>
              <ul className="readiness-list">
                {sections.map(({ label, done }) => (
                  <li key={label}>
                    <span>{label}</span>
                    <span className={done ? "status-done" : "status-pending"}>
                      {done ? <Check size={14} aria-hidden="true" /> : <Circle size={12} aria-hidden="true" />}
                      {done ? (en ? "Done" : "Terisi") : (en ? "Pending" : "Belum")}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </aside>
      </div>
    </StaggerGroup>
  );
}

