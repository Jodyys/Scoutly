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
import { formatJobDate, formatSalary, jobTitle } from "@/features/jobs/format";
import { JobControls } from "@/features/jobs/job-controls";
import { employmentTypes, experienceLevels, normalizeJobUrl, workModes } from "@/features/jobs/schema";

export const metadata: Metadata = { title: "Detail lowongan" };

export default async function JobDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ hasil?: string; telegram?: string }> }) {
  const { id } = await params;
  const { user } = await requireUser();
  const { job, error } = await getJob(id);
  if (error) return <div className="stack"><h1>Detail lowongan</h1><Notice tone="error">Detail lowongan belum dapat dimuat.</Notice><RetryButton /></div>;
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
    ["Sumber", job.source_name], ["Tanggal ditemukan", formatJobDate(job.date_found)],
    ["Tanggal dipublikasikan", job.date_posted && formatJobDate(job.date_posted)],
    ["Mode kerja", job.work_mode && workModes[job.work_mode]], ["Jenis pekerjaan", job.employment_type && employmentTypes[job.employment_type]],
    ["Tingkat pengalaman", job.experience_requirement && experienceLevels[job.experience_requirement]],
    ["Gaji per bulan", formatSalary(job.salary_min, job.salary_max)],
  ];

  return <div className="stack job-page">
    <header className="page-heading job-page-heading"><div><Link className="job-back" href="/lowongan">Job Inbox</Link><h1>{title}</h1>
      {(job.company || job.location) && <p>{[job.company, job.location].filter(Boolean).join(" · ")}</p>}</div>
      <div className="resume-actions"><Link href={`/lowongan/${id}/edit`} className={buttonVariants({ variant: "outline" })}><Pencil size={17} /> Edit lowongan</Link>{source && <a href={source} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "outline" })}><ExternalLink size={17} /> Buka sumber</a>}<Link className={buttonVariants()} href={application.data ? `/lamaran/${application.data.id}` : `/lamaran/tambah?lowongan=${id}`}>{application.data ? "Lihat lamaran" : "Catat lamaran"}</Link></div>
    </header>
    {result === "ditambah" && <Notice tone="success">Lowongan disimpan ke Job Inbox.</Notice>}
    {result === "diubah" && <Notice tone="success">Perubahan lowongan tersimpan.</Notice>}
    {result === "ditambah" && telegram === "terkirim" && <Notice tone="success">Notifikasi Telegram terkirim.</Notice>}
    {result === "ditambah" && telegram === "gagal" && <Notice tone="error">Notifikasi Telegram belum terkirim. Periksa pengaturan bot.</Notice>}
    <section className="panel form-section stack"><h2>Informasi lowongan</h2>
      <dl className="job-detail-grid">{info.map(([label, value]) => value && <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <JobControls id={job.id} title={title} saved={job.is_saved} updatedAt={job.updated_at} />
    </section>
    <section className="panel form-section stack"><h2>Deskripsi lowongan</h2>{job.description ? <p className="job-description">{job.description}</p> : <p className="field-hint">Deskripsi belum ditambahkan.</p>}</section>
    <MatchPanel job={job} />
    <AiMatchCard jobId={job.id} initial={aiEvaluation} />
    <PrepPanel jobId={job.id} jobTitle={title} policy={platformPolicy} initialDocuments={prepDocs} />
    {job.notes && <section className="panel form-section stack"><h2>Catatan pribadi</h2><p className="job-description">{job.notes}</p></section>}
  </div>;
}
