import { ExternalLink, Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Notice } from "@/components/notice";
import { RetryButton } from "@/components/retry-button";
import { buttonVariants } from "@/components/ui/button";
import { getJob } from "@/features/jobs/data";
import { existingApplication } from "@/features/applications/data";
import { MatchPanel } from "@/features/matching/match-panel";
import { AiMatchCard } from "@/features/llm/ai-match-card";
import { getJobEvaluation } from "@/features/llm/matching";
import { listJobDocuments } from "@/features/prep/generator";
import { resolvePlatformPolicy } from "@/features/prep/policies";
import { PrepPanel } from "@/features/prep/prep-panel";
import { requireUser } from "@/lib/auth";
import { formatJobDescription } from "@/features/jobs/clean-description";
import { formatJobDate, formatSalary, jobTitle } from "@/features/jobs/format";
import { JobControls } from "@/features/jobs/job-controls";
import { employmentTypes, experienceLevels, normalizeJobUrl, workModes } from "@/features/jobs/schema";

export const metadata: Metadata = { title: "Detail Lowongan" };

export default async function JobDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ hasil?: string; telegram?: string }> }) {
  const { id } = await params;
  const { user } = await requireUser();
  const { job, error } = await getJob(id);
  if (error) return <div className="stack"><h1>Detail Lowongan</h1><Notice tone="error">Detail lowongan belum dapat dimuat.</Notice><RetryButton /></div>;
  if (!job) notFound();
  const [application, aiEvaluation, prepDocs, platformPolicy] = await Promise.all([
    existingApplication(job.id),
    getJobEvaluation(user.id, job.id).catch(() => null),
    listJobDocuments(user.id, job.id).catch(() => []),
    resolvePlatformPolicy(job.source_url),
  ]);
  const title = jobTitle(job.title);
  const source = job.source_url ? normalizeJobUrl(job.source_url) : null;
  const { hasil: result, telegram } = await searchParams;
  const info = [
    ["Sumber", job.source_name],
    ["Ditemukan", formatJobDate(job.date_found)],
    ["Dipublikasikan", job.date_posted && formatJobDate(job.date_posted)],
    ["Mode", job.work_mode && workModes[job.work_mode]],
    ["Tipe", job.employment_type && employmentTypes[job.employment_type]],
    ["Level", job.experience_requirement && experienceLevels[job.experience_requirement]],
    ["Gaji", formatSalary(job.salary_min, job.salary_max)],
  ];
  const descriptionBlocks = formatJobDescription(job.description);

  const initialChar = (job.company || title || "S").trim().charAt(0).toUpperCase();
  const salaryText = formatSalary(job.salary_min, job.salary_max);
  const heroPills = [
    job.employment_type && employmentTypes[job.employment_type],
    job.experience_requirement && experienceLevels[job.experience_requirement],
    job.work_mode && workModes[job.work_mode],
  ].filter((v): v is NonNullable<typeof v> => Boolean(v));

  return (
    <div className="stack job-page">
      <div className="job-page-heading">
        <Link className="job-back" href="/lowongan">← Lowongan</Link>
        <div className="dash-header-actions">
          <Link href={`/lowongan/${id}/edit`} className={buttonVariants({ variant: "outline", size: "small" })}><Pencil size={14} /> Edit</Link>
          {source && <a href={source} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "outline", size: "small" })}><ExternalLink size={14} /> Sumber</a>}
          <Link className={buttonVariants({ size: "small" })} href={application.data ? `/lamaran/${application.data.id}` : `/lamaran/tambah?lowongan=${id}`}>{application.data ? "Lihat lamaran" : "Lamar"}</Link>
        </div>
      </div>

      <section className="job-detail-hero">
        <span className="job-monogram" style={{ width: "3.4rem", height: "3.4rem", fontSize: "1.35rem", borderRadius: "999px" }} aria-hidden="true">
          {initialChar}
        </span>
        <h1>{title}</h1>
        {job.company && <p className="job-detail-hero-company">{job.company}</p>}
        {heroPills.length > 0 && (
          <div className="job-detail-hero-pills">
            {heroPills.map((pill) => <span key={pill}>{pill}</span>)}
          </div>
        )}
        {(job.location || salaryText) && (
          <div className="job-detail-hero-meta">
            {job.location && <span>{job.location}</span>}
            {salaryText && <span>{salaryText}</span>}
          </div>
        )}
      </section>

      {result === "ditambah" && <Notice tone="success">Lowongan disimpan.</Notice>}
      {result === "diubah" && <Notice tone="success">Perubahan tersimpan.</Notice>}
      {result === "ditambah" && telegram === "terkirim" && <Notice tone="success">Notifikasi Telegram terkirim.</Notice>}
      {result === "ditambah" && telegram === "gagal" && <Notice tone="error">Notifikasi Telegram gagal. Periksa pengaturan bot.</Notice>}

      <div className="dash-split">
        <div className="dash-main-col">
          <section className="panel dash-card">
            <header className="dash-card-header">
              <div>
                <h2>Ringkasan</h2>
                <p>Detail utama dan aksi cepat.</p>
              </div>
            </header>
            <div className="dash-card-body stack">
              <dl className="job-detail-grid">{info.map(([label, value]) => value && <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
              <JobControls id={job.id} title={title} saved={job.is_saved} updatedAt={job.updated_at} />
            </div>
          </section>

          <section className="panel dash-card">
            <header className="dash-card-header">
              <div>
                <h2>Deskripsi</h2>
                <p>Isi lowongan yang sudah dirapikan.</p>
              </div>
            </header>
            <div className="dash-card-body">
              {descriptionBlocks.length > 0 ? (
                <div className="job-description-rich">
                  {descriptionBlocks.map((block, idx) =>
                    block.type === "list" ? (
                      <ul key={idx}>
                        {block.items.map((item, itemIdx) => <li key={itemIdx}>{item}</li>)}
                      </ul>
                    ) : (
                      <p key={idx}>{block.text}</p>
                    ),
                  )}
                </div>
              ) : (
                <p className="dash-empty">Deskripsi belum tersedia.</p>
              )}
            </div>
          </section>

          <PrepPanel jobId={job.id} jobTitle={title} policy={platformPolicy} initialDocuments={prepDocs} />

          {job.notes && (
            <section className="panel dash-card">
              <header className="dash-card-header"><div><h2>Catatan</h2></div></header>
              <div className="dash-card-body"><p className="job-description">{job.notes}</p></div>
            </section>
          )}
        </div>

        <aside className="dash-side-col">
          <AiMatchCard jobId={job.id} initial={aiEvaluation} />
          <MatchPanel job={job} />
        </aside>
      </div>
    </div>
  );
}
