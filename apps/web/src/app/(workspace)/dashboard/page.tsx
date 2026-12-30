import { Bookmark, BookOpen, BriefcaseBusiness, Check, Circle, Sparkles, UserRound } from "lucide-react";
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
import { getWhatsAppPreferences } from "@/features/whatsapp/data";
import { followupWhatsAppLink } from "@/features/whatsapp/links";
import { getCandidateProfile } from "@/features/profile/data";
import { splitList } from "@/features/profile/schema";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const [result, jobs, matches, tracker, whatsapp] = await Promise.all([getCandidateProfile(), jobDashboard(), matchDashboardCount(), applicationDashboard(), getWhatsAppPreferences()]);
  if ("error" in result) return <div className="stack"><h1>Dashboard</h1><Notice tone="error">Ringkasan profil belum dapat dimuat.</Notice><RetryButton /></div>;

  const { profile } = result;
  const sections = [
    { label: "Informasi dasar", done: Boolean(profile), icon: UserRound },
    { label: "Pendidikan", done: Boolean(profile?.educations.length), icon: BookOpen },
    { label: "Pengalaman kerja", done: Boolean(profile?.experiences.length), icon: BriefcaseBusiness },
    { label: "Keterampilan dan lainnya", done: Boolean(profile?.skills || profile?.languages || profile?.certifications), icon: Sparkles },
  ];
  const filled = sections.filter((section) => section.done).length;
  const stats = [
    { title: "Pendidikan", count: profile?.educations.length ?? 0, description: "Riwayat pendidikan", icon: BookOpen },
    { title: "Pengalaman", count: profile?.experiences.length ?? 0, description: "Posisi yang dicantumkan", icon: BriefcaseBusiness },
    { title: "Keterampilan", count: splitList(profile?.skills ?? "").length, description: "Keterampilan yang disimpan", icon: Sparkles },
  ];

  return <div className="stack dashboard">
    <header className="page-heading"><h1>Dashboard</h1><p>Lihat lowongan yang Anda catat dan kelengkapan profil kandidat.</p></header>
    <section className="dashboard-banner" aria-labelledby="dashboard-banner-title">
      <div className="dashboard-banner-copy"><h2 id="dashboard-banner-title">{profile ? `Halo, ${profile.fullName}` : "Mulai dengan profil kandidat"}</h2><p>{profile ? "Perbarui profil saat pengalaman atau keterampilan Anda berubah." : "Simpan informasi dasar, pendidikan, dan pengalaman Anda dalam satu tempat."}</p><Link href={profile ? "/profil" : "/onboarding"} className={buttonVariants({ variant: "outline" })}>{profile ? "Edit profil" : "Isi profil"}</Link></div>
      <div className="dashboard-banner-art" aria-hidden="true"><span><UserRound size={66} strokeWidth={1.55} /></span></div>
    </section>
    <section className="stack" aria-labelledby="job-dashboard-title">
      <header className="job-page-heading job-dashboard-heading"><h2 id="job-dashboard-title">Lowongan Anda</h2><AddJobLink /></header>
      {jobs ? <>
        <div className="job-dashboard-stats">
          <div className="panel stat-card"><span className="section-icon"><BriefcaseBusiness size={19} aria-hidden="true" /></span><h3>Lowongan tersimpan</h3><strong data-testid="job-total">{jobs.total.toLocaleString("id-ID")}</strong></div>
          <div className="panel stat-card"><span className="section-icon"><Bookmark size={19} aria-hidden="true" /></span><h3>Lowongan ditandai</h3><strong data-testid="job-saved">{jobs.saved.toLocaleString("id-ID")}</strong></div>
          <div className="panel stat-card"><span className="section-icon"><Sparkles size={19} aria-hidden="true" /></span><h3>Cocok · skor 70% ke atas</h3><strong data-testid="job-matches">{matches === null ? "—" : matches.toLocaleString("id-ID")}</strong></div>
        </div>
        <div className="panel form-section stack"><div className="job-page-heading"><h3>Lowongan terbaru</h3><Link className="job-back" href="/lowongan">Lihat Job Inbox</Link></div>
          {jobs.recent.length ? <ul className="job-dashboard-recent">{jobs.recent.map((job) => <li key={job.id}><div><Link href={`/lowongan/${job.id}`}>{jobTitle(job.title)}</Link><p>{[job.company, job.location].filter(Boolean).join(" · ") || job.source_name}</p></div><time dateTime={job.date_found}>{formatJobDate(job.date_found)}</time></li>)}</ul> : <p className="field-hint">Lowongan yang baru Anda tambahkan akan muncul di sini.</p>}
        </div>
      </> : <><Notice tone="error">Ringkasan lowongan belum dapat dimuat.</Notice><RetryButton /></>}
    </section>
    <section className="stack" aria-labelledby="tracker-dashboard-title">
      <header className="job-page-heading job-dashboard-heading"><h2 id="tracker-dashboard-title">Lamaran Anda</h2><Link href="/lamaran" className={buttonVariants({ variant: "outline", size: "small" })}>Buka tracker</Link></header>
      {tracker ? <>
        <div className="tracker-dashboard-stats">{([ ["ready", "Siap melamar"], ["applied", "Terkirim"], ["interview", "Wawancara"], ["offers", "Penawaran atau diterima"] ] as const).map(([key, label]) => <div className="panel stat-card" key={key}><h3>{label}</h3><strong data-testid={`tracker-${key}`}>{tracker[key].toLocaleString("id-ID")}</strong></div>)}</div>
        <div className="panel form-section stack"><h3>Follow-up dalam 7 hari dan yang lewat</h3>{tracker.followups.length ? <ul className="job-dashboard-recent">{tracker.followups.map((entry) => <li key={entry.id}><div><Link href={`/lamaran/${entry.id}`}>{jobTitle(entry.title)}</Link>{entry.company && <p>{entry.company}</p>}{whatsapp?.enabled && whatsapp.phone && <a href={followupWhatsAppLink(whatsapp.phone, entry.title, entry.company, entry.follow_up_at)} target="_blank" rel="noreferrer" className="job-back">Buka draf WhatsApp</a>}</div><time dateTime={entry.follow_up_at}>{formatJobDate(entry.follow_up_at)}</time></li>)}</ul> : <p className="field-hint">Belum ada follow-up dalam periode ini.</p>}</div>
        <div className="panel form-section stack"><h3>Aktivitas lamaran terbaru</h3>{tracker.recent.length ? <ul className="job-dashboard-recent">{tracker.recent.map((entry) => <li key={entry.id}><div><Link href={`/lamaran/${entry.application_id}`}>{jobTitle(entry.title)}</Link><p>{statuses[entry.new_status]}</p></div><time dateTime={entry.created_at}>{formatActivityDate(entry.created_at)}</time></li>)}</ul> : <p className="field-hint">Perubahan status lamaran akan muncul di sini.</p>}</div>
      </> : <><Notice tone="error">Ringkasan lamaran belum dapat dimuat.</Notice><RetryButton /></>}
    </section>
    <div className="stats-grid" aria-label="Ringkasan profil">{stats.map(({ title, count, description, icon: Icon }) => <section className="panel stat-card" key={title}><span className="section-icon"><Icon size={19} aria-hidden="true" /></span><h2>{title}</h2><strong>{count.toLocaleString("id-ID")}</strong><p>{description}</p></section>)}</div>
    <section className="panel readiness"><div className="readiness-title"><h2>Bagian profil terisi</h2><span>{filled} dari {sections.length} bagian</span></div><progress value={filled} max={sections.length} aria-label="Bagian profil terisi" /><ul>{sections.map(({ label, done, icon: Icon }) => <li key={label}><Icon size={18} aria-hidden="true" />{label}<span className={done ? "status-done" : ""}>{done ? <Check size={16} aria-hidden="true" /> : <Circle size={13} aria-hidden="true" />}{done ? "Terisi" : "Belum terisi"}</span></li>)}</ul></section>
  </div>;
}
