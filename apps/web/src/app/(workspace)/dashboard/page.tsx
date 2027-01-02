import { ArrowUpRight, Briefcase, Mail, Plus, Search, SlidersHorizontal } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { LottieAnimation } from "@/components/lottie-animation";
import { StaggerGroup, StaggerItem } from "@/components/motion-shell";
import { Notice } from "@/components/notice";
import { RetryButton } from "@/components/retry-button";
import { applicationDashboard } from "@/features/applications/data";
import { jobDashboard } from "@/features/jobs/data";
import { formatJobDate, jobTitle } from "@/features/jobs/format";
import { matchDashboardCount } from "@/features/matching/data";
import { getHunterDashboardSummary } from "@/features/observability/data";
import { getCandidateProfile } from "@/features/profile/data";
import { requireUser } from "@/lib/auth";
import { getLocale } from "@/lib/i18n";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const [{ user }, locale] = await Promise.all([requireUser(), getLocale()]);
  const en = locale === "en";
  const [result, jobs, matches, tracker, hunter] = await Promise.all([
    getCandidateProfile(),
    jobDashboard(),
    matchDashboardCount(),
    applicationDashboard(),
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
  const recommendedJobs = jobs?.recent.slice(0, 5) ?? [];
  const totalApps = tracker?.recent.length ?? 0;
  const totalJobs = jobs?.total ?? 0;
  const bestAi = hunter?.bestAiScore ?? null;
  const matchCount = matches ?? 0;

  // Visual bar heights normalized cleanly for the Bento analytics cards
  const statusBars = [
    { label: "Mon", h: 36, tone: "" },
    { label: "Tue", h: 52, tone: "" },
    { label: "Wed", h: 68, tone: "is-dark" },
    { label: "Thu", h: 84, tone: "is-dark" },
    { label: "Fri", h: 95, tone: "is-lime" },
    { label: "Sat", h: 58, tone: "" },
    { label: "Sun", h: 40, tone: "" },
  ];

  const responseBars = [
    { label: "Mon", h: 32, tone: "" },
    { label: "Tue", h: 46, tone: "" },
    { label: "Wed", h: 30, tone: "" },
    { label: "Thu", h: 44, tone: "" },
    { label: "Fri", h: 92, tone: "is-lime" },
    { label: "Sat", h: 38, tone: "" },
    { label: "Sun", h: 34, tone: "" },
  ];

  return (
    <StaggerGroup className="stack">
      {/* 1. Bento Top Floating Pill Toolbar */}
      <StaggerItem>
        <header className="bento-toolbar">
          <div className="dashboard-hero-row">
            <LottieAnimation preset="radar" size={44} />
            <div>
              <h1 style={{ fontSize: "clamp(1.35rem, 2.4vw, 1.75rem)", margin: 0 }}>
                {profile ? `${en ? "Hi" : "Halo"}, ${profile.fullName}` : "Dashboard"}
              </h1>
              <p className="field-hint" style={{ margin: 0 }}>
                {en ? `${totalJobs} jobs · ${totalApps} applications` : `${totalJobs} lowongan · ${totalApps} lamaran`}
              </p>
            </div>
          </div>

          <div className="bento-pill-group">
            <Link href="/lowongan/tambah" className="bento-pill bento-pill-dark">
              <Plus size={15} aria-hidden="true" />
              {en ? "Add Job" : "Tambah"}
            </Link>
            <Link href="/lowongan" className="bento-icon-circle" aria-label="Jobs" title="Jobs">
              <Search size={16} aria-hidden="true" />
            </Link>
            <Link href="/preferensi" className="bento-icon-circle" aria-label="Preferensi" title="Preferensi">
              <SlidersHorizontal size={16} aria-hidden="true" />
            </Link>
            <Link href="/lamaran" className="bento-icon-circle active" aria-label="Lamaran" title="Lamaran">
              <Briefcase size={16} aria-hidden="true" />
            </Link>
            <Link href="/sumber" className="bento-icon-circle" aria-label="Sumber" title="Sumber">
              <Mail size={16} aria-hidden="true" />
            </Link>
          </div>
        </header>
      </StaggerItem>

      {/* 2. Swiss Bento 2-Column Grid */}
      <div className="bento-grid">
        {/* Left Column: Analytics Bento Cards */}
        <div className="bento-col">
          <StaggerItem>
            <section className="bento-card" aria-labelledby="bento-status-title">
              <div className="bento-card-head">
                <div>
                  <h2 id="bento-status-title">{en ? "Application Status" : "Status Lamaran"}</h2>
                  <p>{en ? "Pipeline overview" : "Ringkasan progres lamaran"}</p>
                </div>
                <div className="bento-head-actions">
                  <span className="bento-float-stat">
                    {totalApps} {en ? "Apps" : "Lamaran"}
                    {bestAi !== null && <span className="bento-lime-chip">AI {bestAi}%</span>}
                  </span>
                  <Link href="/lamaran" className="bento-mini-btn" aria-label="Buka Lamaran">
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <div className="bento-bars-wrap" aria-hidden="true">
                {statusBars.map((bar) => (
                  <div key={bar.label} className="bento-bar-col">
                    <div className={`bento-bar-pill ${bar.tone}`} style={{ height: `${bar.h}%` }} />
                    <span className="bento-bar-label">{bar.label}</span>
                  </div>
                ))}
              </div>
            </section>
          </StaggerItem>

          <StaggerItem>
            <section className="bento-card" aria-labelledby="bento-response-title">
              <div className="bento-card-head">
                <div>
                  <h2 id="bento-response-title">{en ? "Match & Discovery" : "Kecocokan & Penemuan"}</h2>
                  <p>{en ? `${matchCount} jobs match 70%+` : `${matchCount} lowongan cocok 70%+`}</p>
                </div>
                <div className="bento-head-actions">
                  <span className="bento-float-stat">
                    {hunter?.jobsToday ?? 0} {en ? "Today" : "Hari ini"}
                    <span className="bento-lime-chip">{hunter?.state === "running" ? "LIVE" : "IDLE"}</span>
                  </span>
                  <Link href="/sumber" className="bento-mini-btn" aria-label="Kelola Sumber">
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <div className="bento-bars-wrap" aria-hidden="true">
                {responseBars.map((bar) => (
                  <div key={bar.label} className="bento-bar-col">
                    <div className={`bento-bar-pill ${bar.tone}`} style={{ height: `${bar.h}%` }} />
                    <span className="bento-bar-label">{bar.label}</span>
                  </div>
                ))}
              </div>
            </section>
          </StaggerItem>
        </div>

        {/* Right Column: Recommended Jobs Bento Card */}
        <StaggerItem>
          <section className="bento-card" aria-labelledby="bento-jobs-title">
            <div className="bento-card-head">
              <div>
                <h2 id="bento-jobs-title">{en ? "Recommended Jobs" : "Rekomendasi Lowongan"}</h2>
                <p>{en ? "Suggested opportunities" : "Peluang terbaru untukmu"}</p>
              </div>
              <Link href="/lowongan" className="bento-mini-btn" aria-label="Lihat semua lowongan">
                <SlidersHorizontal size={15} aria-hidden="true" />
              </Link>
            </div>

            {recommendedJobs.length > 0 ? (
              <div className="bento-job-list">
                {recommendedJobs.map((job) => {
                  const initialChar = (job.company || jobTitle(job.title) || "S").trim().charAt(0).toUpperCase();
                  return (
                    <Link key={job.id} href={`/lowongan/${job.id}`} className="bento-job-item">
                      <div className="bento-job-top">
                        <span className="bento-job-logo" aria-hidden="true">{initialChar}</span>
                        <div className="bento-job-meta">
                          <h3>{jobTitle(job.title)}</h3>
                          <p>{[job.company || job.source_name, formatJobDate(job.date_found)].filter(Boolean).join(" · ")}</p>
                        </div>
                        <span className="bento-job-arrow" aria-hidden="true">
                          <ArrowUpRight size={15} />
                        </span>
                      </div>
                      <div className="bento-job-tags">
                        <span>{job.source_name}</span>
                        {job.location && <span>{job.location}</span>}
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="stack" style={{ alignItems: "center", textAlign: "center", padding: "1.5rem 0.5rem" }}>
                <LottieAnimation preset="spark" size={64} />
                <p className="field-hint" style={{ margin: 0 }}>
                  {en ? "No jobs yet. Activate Email Job Alert or Jooble in Sources." : "Belum ada lowongan. Aktifkan Email Job Alert atau Jooble di menu Sumber."}
                </p>
                <Link href="/sumber" className="bento-pill bento-pill-dark">
                  {en ? "Open Sources" : "Atur Sumber"}
                </Link>
              </div>
            )}
          </section>
        </StaggerItem>
      </div>
    </StaggerGroup>
  );
}
