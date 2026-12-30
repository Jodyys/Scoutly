import type { Metadata } from "next";
import Link from "next/link";
import { JobForm } from "@/features/jobs/job-form";
import { emptyJob } from "@/features/jobs/schema";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Tambah lowongan" };

export default async function AddJobPage() {
  await requireUser();
  return <div className="stack job-page"><header className="page-heading"><Link className="job-back" href="/lowongan">Job Pipeline</Link><h1>Tambah lowongan</h1><p>Catat lowongan yang ingin disimpan ke pipeline.</p></header><JobForm initial={emptyJob()} /></div>;
}
