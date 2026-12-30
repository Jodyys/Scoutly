import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Notice } from "@/components/notice";
import { RetryButton } from "@/components/retry-button";
import { draftFromJob, getJob } from "@/features/jobs/data";
import { jobTitle } from "@/features/jobs/format";
import { JobForm } from "@/features/jobs/job-form";

export const metadata: Metadata = { title: "Edit lowongan" };

export default async function EditJobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { job, error } = await getJob(id);
  if (error) return <div className="stack"><h1>Edit lowongan</h1><Notice tone="error">Detail lowongan belum dapat dimuat.</Notice><RetryButton /></div>;
  if (!job) notFound();
  return <div className="stack job-page"><header className="page-heading"><Link className="job-back" href={`/lowongan/${job.id}`}>Detail lowongan</Link><h1>Edit lowongan</h1><p>{jobTitle(job.title)}</p></header><JobForm initial={draftFromJob(job)} job={{ id: job.id, updatedAt: job.updated_at }} /></div>;
}
