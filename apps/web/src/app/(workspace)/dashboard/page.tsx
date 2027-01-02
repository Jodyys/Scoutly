import { ArrowUpRight, Bookmark, SlidersHorizontal, Sparkles } from "lucide-react";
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
  const featuredJobs = jobs?.recent.slice(0, 3) ?? [];
  const recentJobs = jobs?.recent ?? [];

  return (
    <StaggerGroup className="stack dashboard-v2">
      {/* 1. Editorial Greeting Header */}
      <StaggerItem>
        <header className="dash-header">
          <div className="dashboard-hero-row">
            <LottieAnimation preset="radar" size={54} />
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
            {hunter && (
              <Link href="/sumber" className="hunter-pill-badge">
                <span className={`status-dot status-dot-${hunter.state === "running" ? "ok" : hunter.state === "error" ? "err" : "idle"}`} aria-hidden="true" />
                {hunter.state === "running" ? (en ? "Hunter Active" : "Hunter Aktif") : (en ? "Hunter Idle" : "Hunter Jeda")}
                {hunter.bestAiScore !== null ? ` · AI ${hunter.bestAiScore}%` : ""}
              </Link>
            )}
            {!profile && (
              <Link href="/onboarding" className={buttonVariants({ size: "small" })}>
                {en ? "Complete profile" : "Isi profil"}
              </Link>
            )}
          </div>
        </header>
      </StaggerItem>

      {/* 2. Pill Search Bar + Emerald Filter Circle */}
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

      {/* 3. Most Match / Featured Horizontal Carousel */}
      <StaggerItem>
        <section className="stack" aria-labelledby="featured-section-title">
          <div className="section-row-header">
            <h2 id="featured-section-title">
              {en ? "Most Match Jobs" : "Pilihan Utama Untukmu"}
              {matches !== null && matches > 0 && (
                <span className="section-count-chip">
                  <Sparkles size={12} aria-hidden="true" /> {matches} cocok 70%+
                </span>
              )}
            </h2>
            <Link href="/preferensi" className="section-row-link">
              {en ? "Change interest" : "Ubah minat"}
            </Link>
          </div>

          {featuredJobs.length > 0 ? (
            <div className="match-carousel">
              {featuredJobs.map((job, idx) => {
                const isPrimary = idx === 0;
                const initialChar = (job.company || jobTitle(job.title) || "S").trim().charAt(0).toUpperCase();
                return (
                  <Link
                    key={job.id}
                    href={`/lowongan/${job.id}`}
                    className={`match-card ${isPrimary ? "match-card-amber" : "match-card-white"}`}
                  >
                    <div className="match-card-top">
                      <span className="job-monogram" aria-hidden="true">{initialChar}</span>
                      <Bookmark size={18} aria-hidden="true" className="match-card-bookmark" />
                    </div>
                    <div className="match-card-body">
                      <span className="match-card-company">{job.company || job.source_name}</span>
                      <h3>{jobTitle(job.title)}</h3>
                      <p>{job.location || (en ? "Indonesia / Remote" : "Indonesia / Remote")}</p>
                    </div>
                    <div className="match-card-pills">
                      <span>{job.source_name}</span>
                      <span>{formatJobDate(job.date_found)}</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="panel form-section empty-editorial">
              <LottieAnimation preset="spark" size={64} />
              <div>
                <h3>{en ? "No jobs discovered yet" : "Belum ada lowongan masuk"}</h3>
                <p className="field-hint">{en ? "Connect Email Job Alert or Jooble in Sources to start discovering." : "Aktifkan Email Job Alert atau Jooble di menu Sumber untuk mulai mencari."}</p>
              </div>
              <Link href="/sumber" className={buttonVariants({ size: "small" })}>
                {en ? "Open Sources" : "Atur Sumber"}
              </Link>
            </div>
          )}
        </section>
      </StaggerItem>

      {/* 4. Recently Discovered Jobs (Jobs2Liv "Recently Viewed" style) */}
      <StaggerItem>
        <section className="stack" aria-labelledby="recent-section-title">
          <div className="section-row-header">
            <h2 id="recent-section-title">{en ? "Recently Discovered" : "Lowongan Terbaru"}</h2>
            <Link href="/lowongan" className="section-row-link">
              {en ? "See all" : "Lihat semua"} <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>

          {jobs ? (
            recentJobs.length > 0 ? (
              <div className="recent-jobs-deck">
                {recentJobs.map((job) => {
                  const initialChar = (job.company || jobTitle(job.title) || "S").trim().charAt(0).toUpperCase();
                  return (
                    <Link key={job.id} href={`/lowongan/${job.id}`} className="recent-job-row">
                      <span className="job-monogram" aria-hidden="true">{initialChar}</span>
                      <div className="recent-job-info">
                        <span className="recent-job-company">{job.company || job.source_name}</span>
                        <h3>{jobTitle(job.title)}</h3>
                        <p>{job.location || job.source_name}</p>
                      </div>
                      <div className="recent-job-pills">
                        <span>{job.source_name}</span>
                        <span>{formatJobDate(job.date_found)}</span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <p className="field-hint">{en ? "No recent jobs yet." : "Belum ada lowongan terbaru."}</p>
            )
          ) : (
            <div className="stack">
              <Notice tone="error">{en ? "Unable to load jobs." : "Daftar lowongan belum dapat dimuat."}</Notice>
              <RetryButton />
            </div>
          )}
        </section>
      </StaggerItem>

      {/* 5. Active Applications Strip */}
      {tracker && tracker.recent.length > 0 && (
        <StaggerItem>
          <section className="stack" aria-labelledby="tracker-section-title">
            <div className="section-row-header">
              <h2 id="tracker-section-title">{en ? "Active Applications" : "Lamaran Aktif"}</h2>
              <Link href="/lamaran" className="section-row-link">
                {en ? "Open tracker" : "Lihat semua"} <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            </div>
            <div className="recent-jobs-deck">
              {tracker.recent.slice(0, 3).map((item) => (
                <Link key={item.id} href={`/lamaran/${item.application_id}`} className="recent-job-row">
                  <div className="recent-job-info">
                    <h3>{jobTitle(item.title)}</h3>
                    <p>{formatActivityDate(item.created_at)}</p>
                  </div>
                  <div className="recent-job-pills">
                    <span className="pill-navy-solid">{statuses[item.new_status]}</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        </StaggerItem>
      )}
    </StaggerGroup>
  );
}
