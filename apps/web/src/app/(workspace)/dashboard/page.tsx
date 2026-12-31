import { Activity, Bookmark, BookOpen, BriefcaseBusiness, Check, Circle, Cpu, Radar, Sparkles, UserRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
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
  if ("error" in result) return <div className="stack"><h1>Dashboard</h1><Notice tone="error">{en ? "Unable to load profile summary." : "Ringkasan profil belum dapat dimuat."}</Notice><RetryButton /></div>;

  const { profile } = result;
  const sections = [
    { label: en ? "Basic information" : "Informasi dasar", done: Boolean(profile), icon: UserRound },
    { label: en ? "Education" : "Pendidikan", done: Boolean(profile?.educations.length), icon: BookOpen },
    { label: en ? "Work experience" : "Pengalaman kerja", done: Boolean(profile?.experiences.length), icon: BriefcaseBusiness },
    { label: en ? "Skills & more" : "Keterampilan dan lainnya", done: Boolean(profile?.skills || profile?.languages || profile?.certifications), icon: Sparkles },
  ];
  const filled = sections.filter((section) => section.done).length;
  const stats = [
    { title: en ? "Education" : "Pendidikan", count: profile?.educations.length ?? 0, description: en ? "Academic history" : "Riwayat pendidikan", icon: BookOpen },
    { title: en ? "Experience" : "Pengalaman", count: profile?.experiences.length ?? 0, description: en ? "Roles listed" : "Posisi yang dicantumkan", icon: BriefcaseBusiness },
    { title: en ? "Skills" : "Keterampilan", count: splitList(profile?.skills ?? "").length, description: en ? "Saved skills" : "Keterampilan yang disimpan", icon: Sparkles },
  ];

  const hunterStateLabel = !hunter
    ? "—"
    : hunter.state === "running"
      ? (en ? "Running" : "Aktif")
      : hunter.state === "error"
        ? (en ? "Attention" : "Ada Error")
        : (en ? "Paused" : "Dijeda");

  return <div className="stack dashboard">
    <header className="page-heading">
      <h1>Dashboard</h1>
      <p>{en ? "Monitor Job Hunter status, AI matches, and application progress." : "Pantau status Job Hunter, kecocokan AI, dan progres lamaran Anda."}</p>
    </header>

    {hunter && (
      <section className="stack" aria-labelledby="hunter-status-title">
        <header className="job-page-heading job-dashboard-heading">
          <h2 id="hunter-status-title">{en ? "Job Hunter & System Health" : "Status Job Hunter & Sistem"}</h2>
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <Link href="/sumber" className={buttonVariants({ variant: "outline", size: "small" })}><Radar size={15} aria-hidden="true" /> {en ? "Sources" : "Sumber"}</Link>
            <Link href="/logs" className={buttonVariants({ variant: "ghost", size: "small" })}><Activity size={15} aria-hidden="true" /> {en ? "Logs" : "Log"}</Link>
          </div>
        </header>
        <div className="tracker-dashboard-stats">
          <div className="panel stat-card">
            <span className="section-icon"><Radar size={19} aria-hidden="true" /></span>
            <h3>{en ? "Hunter State" : "Status Hunter"}</h3>
            <strong>{hunterStateLabel}</strong>
            <p>{en ? `${hunter.enabledSources}/${hunter.totalSources} active sources` : `${hunter.enabledSources}/${hunter.totalSources} sumber aktif`}</p>
          </div>
          <div className="panel stat-card">
            <span className="section-icon"><BriefcaseBusiness size={19} aria-hidden="true" /></span>
            <h3>{en ? "Discovered Today" : "Ditemukan Hari Ini"}</h3>
            <strong>{hunter.jobsToday.toLocaleString("id-ID")}</strong>
            <p>{hunter.lastScanAt ? `${en ? "Last scan" : "Scan terakhir"}: ${formatActivityDate(hunter.lastScanAt)}` : (en ? "No scan yet" : "Belum ada scan")}</p>
          </div>
          <div className="panel stat-card">
            <span className="section-icon"><Sparkles size={19} aria-hidden="true" /></span>
            <h3>{en ? "Best AI Match" : "Skor AI Terbaik"}</h3>
            <strong>{hunter.bestAiScore !== null ? `${hunter.bestAiScore}%` : "—"}</strong>
            <p>{en ? `${hunter.aiEvaluatedCount} jobs evaluated` : `${hunter.aiEvaluatedCount} lowongan dievaluasi`}</p>
          </div>
          <div className="panel stat-card">
            <span className="section-icon"><Cpu size={19} aria-hidden="true" /></span>
            <h3>{en ? "LLM & Telegram" : "LLM & Telegram"}</h3>
            <strong>{hunter.llmCalls24h}</strong>
            <p>{en ? "LLM calls (24h)" : "Panggilan LLM (24j)"} · Telegram {hunter.telegramEnabled ? "ON" : "OFF"}</p>
          </div>
        </div>
      </section>
    )}

    <section className="dashboard-banner" aria-labelledby="dashboard-banner-title">
      <div className="dashboard-banner-copy">
        <h2 id="dashboard-banner-title">{profile ? `${en ? "Welcome back" : "Halo"}, ${profile.fullName}` : (en ? "Start with your candidate profile" : "Mulai dengan profil kandidat")}</h2>
        <p>{profile ? (en ? "Keep your verified profile updated so AI matching and tailored documents stay accurate." : "Perbarui profil terverifikasi agar skor AI dan dokumen lamaran tetap akurat.") : (en ? "Store your experience, education, and skills in one place." : "Simpan informasi dasar, pendidikan, dan pengalaman Anda dalam satu tempat.")}</p>
        <Link href={profile ? "/profil" : "/onboarding"} className={buttonVariants({ variant: "outline" })}>{profile ? (en ? "Edit profile" : "Edit profil") : (en ? "Complete profile" : "Isi profil")}</Link>
      </div>
      <div className="dashboard-banner-art" aria-hidden="true"><span><UserRound size={66} strokeWidth={1.55} /></span></div>
    </section>

    <section className="stack" aria-labelledby="job-dashboard-title">
      <header className="job-page-heading job-dashboard-heading"><h2 id="job-dashboard-title">{en ? "Job Pipeline" : "Lowongan Anda"}</h2><AddJobLink /></header>
      {jobs ? <>
        <div className="job-dashboard-stats">
          <div className="panel stat-card"><span className="section-icon"><BriefcaseBusiness size={19} aria-hidden="true" /></span><h3>{en ? "Saved Jobs" : "Lowongan tersimpan"}</h3><strong data-testid="job-total">{jobs.total.toLocaleString("id-ID")}</strong></div>
          <div className="panel stat-card"><span className="section-icon"><Bookmark size={19} aria-hidden="true" /></span><h3>{en ? "Bookmarked" : "Lowongan ditandai"}</h3><strong data-testid="job-saved">{jobs.saved.toLocaleString("id-ID")}</strong></div>
          <div className="panel stat-card"><span className="section-icon"><Sparkles size={19} aria-hidden="true" /></span><h3>{en ? "Matches · 70%+" : "Cocok · skor 70% ke atas"}</h3><strong data-testid="job-matches">{matches === null ? "—" : matches.toLocaleString("id-ID")}</strong></div>
        </div>
        <div className="panel form-section stack"><div className="job-page-heading"><h3>{en ? "Recent Jobs" : "Lowongan terbaru"}</h3><Link className="job-back" href="/lowongan">{en ? "Open Job Pipeline" : "Lihat Job Pipeline"}</Link></div>
          {jobs.recent.length ? <ul className="job-dashboard-recent">{jobs.recent.map((job) => <li key={job.id}><div><Link href={`/lowongan/${job.id}`}>{jobTitle(job.title)}</Link><p>{[job.company, job.location].filter(Boolean).join(" · ") || job.source_name}</p></div><time dateTime={job.date_found}>{formatJobDate(job.date_found)}</time></li>)}</ul> : <p className="field-hint">{en ? "Newly discovered or added jobs will appear here." : "Lowongan yang baru Anda tambahkan akan muncul di sini."}</p>}
        </div>
      </> : <><Notice tone="error">{en ? "Unable to load job summary." : "Ringkasan lowongan belum dapat dimuat."}</Notice><RetryButton /></>}
    </section>

    <section className="stack" aria-labelledby="tracker-dashboard-title">
      <header className="job-page-heading job-dashboard-heading"><h2 id="tracker-dashboard-title">{en ? "Applications" : "Lamaran Anda"}</h2><Link href="/lamaran" className={buttonVariants({ variant: "outline", size: "small" })}>{en ? "Open tracker" : "Buka tracker"}</Link></header>
      {tracker ? <>
        <div className="tracker-dashboard-stats">{([
          ["ready", en ? "Ready" : "Siap melamar"],
          ["applied", en ? "Submitted" : "Terkirim"],
          ["interview", en ? "Interview" : "Wawancara"],
          ["offers", en ? "Offers" : "Penawaran atau diterima"],
        ] as const).map(([key, label]) => <div className="panel stat-card" key={key}><h3>{label}</h3><strong data-testid={`tracker-${key}`}>{tracker[key].toLocaleString("id-ID")}</strong></div>)}</div>
        <div className="panel form-section stack"><h3>{en ? "Follow-ups due in 7 days" : "Follow-up dalam 7 hari dan yang lewat"}</h3>{tracker.followups.length ? <ul className="job-dashboard-recent">{tracker.followups.map((entry) => <li key={entry.id}><div><Link href={`/lamaran/${entry.id}`}>{jobTitle(entry.title)}</Link>{entry.company && <p>{entry.company}</p>}{whatsapp?.enabled && whatsapp.phone && <a href={followupWhatsAppLink(whatsapp.phone, entry.title, entry.company, entry.follow_up_at)} target="_blank" rel="noreferrer" className="job-back">{en ? "Open WhatsApp draft" : "Buka draf WhatsApp"}</a>}</div><time dateTime={entry.follow_up_at}>{formatJobDate(entry.follow_up_at)}</time></li>)}</ul> : <p className="field-hint">{en ? "No follow-ups due in this window." : "Belum ada follow-up dalam periode ini."}</p>}</div>
        <div className="panel form-section stack"><h3>{en ? "Recent application activity" : "Aktivitas lamaran terbaru"}</h3>{tracker.recent.length ? <ul className="job-dashboard-recent">{tracker.recent.map((entry) => <li key={entry.id}><div><Link href={`/lamaran/${entry.application_id}`}>{jobTitle(entry.title)}</Link><p>{statuses[entry.new_status]}</p></div><time dateTime={entry.created_at}>{formatActivityDate(entry.created_at)}</time></li>)}</ul> : <p className="field-hint">{en ? "Application status updates will appear here." : "Perubahan status lamaran akan muncul di sini."}</p>}</div>
      </> : <><Notice tone="error">{en ? "Unable to load application summary." : "Ringkasan lamaran belum dapat dimuat."}</Notice><RetryButton /></>}
    </section>

    <div className="stats-grid" aria-label="Ringkasan profil">{stats.map(({ title, count, description, icon: Icon }) => <section className="panel stat-card" key={title}><span className="section-icon"><Icon size={19} aria-hidden="true" /></span><h2>{title}</h2><strong>{count.toLocaleString("id-ID")}</strong><p>{description}</p></section>)}</div>
    <section className="panel readiness"><div className="readiness-title"><h2>{en ? "Profile completeness" : "Bagian profil terisi"}</h2><span>{filled} / {sections.length}</span></div><progress value={filled} max={sections.length} aria-label="Profile completeness" /><ul>{sections.map(({ label, done, icon: Icon }) => <li key={label}><Icon size={18} aria-hidden="true" />{label}<span className={done ? "status-done" : ""}>{done ? <Check size={16} aria-hidden="true" /> : <Circle size={13} aria-hidden="true" />}{done ? (en ? "Done" : "Terisi") : (en ? "Pending" : "Belum terisi")}</span></li>)}</ul></section>
  </div>;
}
