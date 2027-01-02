import { ArrowUpRight, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { LottieAnimation } from "@/components/lottie-animation";
import { StaggerGroup, StaggerItem } from "@/components/motion-shell";
import { Notice } from "@/components/notice";
import { RetryButton } from "@/components/retry-button";
import { applicationDashboard } from "@/features/applications/data";
import { jobDashboard } from "@/features/jobs/data";
import { formatJobDate, jobTitle } from "@/features/jobs/format";
import { getHunterDashboardSummary } from "@/features/observability/data";
import { getCandidateProfile } from "@/features/profile/data";
import { requireUser } from "@/lib/auth";
import { getLocale } from "@/lib/i18n";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const [{ user }, locale] = await Promise.all([requireUser(), getLocale()]);
  const en = locale === "en";
  const [result, jobs, tracker, hunter] = await Promise.all([
    getCandidateProfile(),
    jobDashboard(),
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

  const featured = jobs?.recent[0] ?? null;
  const listJobs = jobs?.recent.slice(1) ?? [];
  const totalApps = tracker?.recent.length ?? 0;
  const bestAi = hunter?.bestAiScore ?? null;

  return (
    <StaggerGroup className="stack">
      {/* 1. Clean Pill Search Bar */}
      <StaggerItem>
        <form action="/lowongan" method="get" className="search-pill-form" role="search">
          <Search size={17} aria-hidden="true" style={{ color: "#78716C", flexShrink: 0 }} />
          <input
            type="search"
            name="q"
            placeholder={en ? "Search roles, skills, or companies..." : "Cari posisi, skill, atau perusahaan..."}
            aria-label={en ? "Search jobs" : "Cari lowongan"}
          />
          <button type="submit">{en ? "Search" : "Cari"}</button>
        </form>
      </StaggerItem>

      {/* 2. Horizontal Quick Filter Chips */}
      <StaggerItem>
        <div className="warm-chips-row" aria-label={en ? "Quick filters" : "Filter cepat"}>
          <Link href="/lowongan" className="warm-chip active">{en ? "All Jobs" : "Semua"}</Link>
          <Link href="/lowongan?view=saved" className="warm-chip">{en ? "Saved" : "Tersimpan"}</Link>
          <Link href="/lowongan?mode=remote" className="warm-chip">Remote</Link>
          <Link href="/lowongan?tipe=full_time" className="warm-chip">Full-time</Link>
          <Link href="/lamaran" className="warm-chip">
            {en ? `Applications (${totalApps})` : `Lamaran (${totalApps})`}
          </Link>
          <Link href="/sumber" className="warm-chip">{en ? "Sources" : "Sumber"}</Link>
        </div>
      </StaggerItem>

      {/* 3. Featured Opportunity Card (Konsep 3 Hero) */}
      {featured ? (
        <StaggerItem>
          <section className="warm-featured-card" aria-label={en ? "Featured Opportunity" : "Lowongan Unggulan"}>
            <div className="warm-featured-top">
              <span className="warm-eyebrow">
                {en ? "Featured Opportunity" : "Pilihan Utama"}
              </span>
              <span className="warm-coral-badge">
                {bestAi !== null ? `${bestAi}% Match` : (en ? "New Match" : "Terbaru")}
              </span>
            </div>
            <div>
              <h2 className="warm-featured-title">{jobTitle(featured.title)}</h2>
              <p className="warm-featured-sub">
                {[featured.company || featured.source_name, featured.location, formatJobDate(featured.date_found)]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <div className="warm-featured-foot">
              <div className="warm-tags">
                <span>{featured.source_name}</span>
                {featured.location && <span>{featured.location}</span>}
              </div>
              <Link href={`/lowongan/${featured.id}`} className="warm-btn-espresso">
                {en ? "View Job" : "Lihat Lowongan"}
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </section>
        </StaggerItem>
      ) : (
        <StaggerItem>
          <section className="warm-featured-card" style={{ justifyItems: "center", textAlign: "center" }}>
            <LottieAnimation preset="spark" size={64} />
            <h2 className="warm-featured-title">{en ? "No jobs discovered yet" : "Belum ada lowongan masuk"}</h2>
            <p className="warm-featured-sub">
              {en ? "Enable Email Job Alert or Jooble in Sources to start discovering." : "Aktifkan Email Job Alert atau Jooble di menu Sumber untuk mulai mencari."}
            </p>
            <Link href="/sumber" className="warm-btn-espresso">
              {en ? "Open Sources" : "Atur Sumber"}
            </Link>
          </section>
        </StaggerItem>
      )}

      {/* 4. Clean Scannable Job List */}
      {listJobs.length > 0 && (
        <StaggerItem>
          <section className="warm-job-list" aria-label={en ? "Latest Jobs" : "Lowongan Terbaru"}>
            {listJobs.map((job) => {
              const initialChar = (job.company || jobTitle(job.title) || "S").trim().charAt(0).toUpperCase();
              return (
                <Link key={job.id} href={`/lowongan/${job.id}`} className="warm-job-card">
                  <span className="warm-monogram" aria-hidden="true">{initialChar}</span>
                  <div className="warm-job-body">
                    <h3>{jobTitle(job.title)}</h3>
                    <p>{[job.company || job.source_name, job.location].filter(Boolean).join(" · ")}</p>
                  </div>
                  <div className="warm-job-right">
                    <span className="warm-coral-badge">{job.source_name}</span>
                  </div>
                </Link>
              );
            })}
          </section>
        </StaggerItem>
      )}
    </StaggerGroup>
  );
}
