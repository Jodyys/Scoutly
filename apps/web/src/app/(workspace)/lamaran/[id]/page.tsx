import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Notice } from "@/components/notice";
import { RetryButton } from "@/components/retry-button";
import { ApplicationForm } from "@/features/applications/application-form";
import { applicationEvents, formatActivityDate, getTrackerRecord, resumeOptions } from "@/features/applications/data";
import { statuses } from "@/features/applications/schema";
import { jobTitle } from "@/features/jobs/format";
import { buttonVariants } from "@/components/ui/button";
import { getWhatsAppPreferences } from "@/features/whatsapp/data";
import { followupWhatsAppLink } from "@/features/whatsapp/links";

export const metadata: Metadata = { title: "Detail lamaran" };

export default async function ApplicationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ hasil?: string }> }) {
  const { id } = await params;
  const { record, error } = await getTrackerRecord(id);
  if (error) return <div className="stack"><h1>Detail lamaran</h1><Notice tone="error">Detail lamaran belum dapat dimuat.</Notice><RetryButton /></div>;
  if (!record) notFound();
  const [events, resumes, whatsapp] = await Promise.all([applicationEvents(id), resumeOptions(), getWhatsAppPreferences()]);
  const initial = { status: record.status, resume_id: record.resume_id ?? "", applied_at: record.applied_at ?? "", follow_up_at: record.follow_up_at ?? "", notes: record.notes ?? "" };

  return <div className="stack job-page">
    <header className="job-page-heading">
      <div>
        <Link className="job-back" href="/lamaran">← Lamaran</Link>
        <h1>{jobTitle(record.job?.title ?? null)}</h1>
        {record.job?.company && <p className="field-hint">{record.job.company}</p>}
      </div>
      {whatsapp?.enabled && whatsapp.phone && record.follow_up_at && (
        <a className={buttonVariants({ variant: "outline", size: "small" })} href={followupWhatsAppLink(whatsapp.phone, record.job?.title ?? null, record.job?.company ?? null, record.follow_up_at)} target="_blank" rel="noreferrer">Buka draf WhatsApp</a>
      )}
    </header>
    {(await searchParams).hasil === "ditambah" && <Notice tone="success">Lamaran dicatat di tracker.</Notice>}
    <div className="job-detail-layout">
      <div className="stack">
        {resumes ? <ApplicationForm id={id} job={record.job_id} revision={record.updated_at} initial={initial} resumes={resumes} /> : <div className="stack"><Notice tone="error">Daftar CV belum dapat dimuat.</Notice><RetryButton /></div>}
      </div>
      <aside className="stack">
        <section className="panel form-section stack">
          <h2>Riwayat status</h2>
          {events === null ? <Notice tone="error">Riwayat belum dapat dimuat.</Notice> : events.length ? <ul className="job-dashboard-recent">{events.map((entry) => <li key={entry.id}>
            <div><strong>{entry.old_status ? `${statuses[entry.old_status]} → ${statuses[entry.new_status]}` : statuses[entry.new_status]}</strong></div><time dateTime={entry.created_at}>{formatActivityDate(entry.created_at)}</time>
          </li>)}</ul> : <p className="field-hint">Belum ada perubahan status.</p>}
        </section>
      </aside>
    </div>
  </div>;
}
