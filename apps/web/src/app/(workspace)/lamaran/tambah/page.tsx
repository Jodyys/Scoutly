import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Notice } from "@/components/notice";
import { RetryButton } from "@/components/retry-button";
import { existingApplication, resumeOptions } from "@/features/applications/data";
import { ApplicationForm } from "@/features/applications/application-form";
import { getJob } from "@/features/jobs/data";
import { jobTitle } from "@/features/jobs/format";
import { jobId } from "@/features/jobs/schema";

export const metadata: Metadata = { title: "Catat lamaran" };

export default async function AddApplicationPage({ searchParams }: { searchParams: Promise<{ lowongan?: string }> }) {
  const id = jobId.safeParse((await searchParams).lowongan);
  if (!id.success) redirect("/lowongan");
  const [jobResult, existing, resumes] = await Promise.all([getJob(id.data), existingApplication(id.data), resumeOptions()]);
  if (jobResult.error || existing.error || !resumes) return <div className="stack"><h1>Catat lamaran</h1><Notice tone="error">Data lamaran belum dapat dimuat.</Notice><RetryButton /></div>;
  if (!jobResult.job) notFound();
  if (existing.data) redirect(`/lamaran/${existing.data.id}`);

  return <div className="stack job-page"><header className="page-heading"><Link className="job-back" href="/lamaran">Tracker lamaran</Link><h1>Catat lamaran</h1><p>{jobTitle(jobResult.job.title)}</p></header>
    <ApplicationForm job={id.data} resumes={resumes} initial={{ status: "saved", resume_id: resumes.find((resume) => resume.is_default)?.id ?? "", applied_at: "", follow_up_at: "", notes: "" }} />
  </div>;
}
