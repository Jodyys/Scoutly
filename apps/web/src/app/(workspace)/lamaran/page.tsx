import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Search } from "lucide-react";
import { LottieAnimation } from "@/components/lottie-animation";
import { Notice } from "@/components/notice";
import { RetryButton } from "@/components/retry-button";
import { Button, buttonVariants } from "@/components/ui/button";
import { applicationPageSize, listApplications } from "@/features/applications/data";
import { readApplicationFilters, statuses, trackerHref } from "@/features/applications/schema";
import { formatJobDate, jobTitle } from "@/features/jobs/format";

export const metadata: Metadata = { title: "Lamaran" };

export default async function ApplicationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const filters = readApplicationFilters(query);
  const invalidDate = filters.dari && filters.sampai && filters.dari > filters.sampai;
  const result = invalidDate ? null : await listApplications(filters);
  if (filters.halaman > 1 && result?.error?.code === "PGRST103") redirect(trackerHref({ ...filters, halaman: 1 }));
  const pages = Math.max(1, Math.ceil((result?.count ?? 0) / applicationPageSize));
  if (result && !result.error && filters.halaman > pages) redirect(trackerHref({ ...filters, halaman: pages }));
  const filtered = Boolean(filters.q || filters.status || filters.dari || filters.sampai);

  return <div className="stack job-page">
    <header className="dash-header">
      <div className="dashboard-hero-row">
        <LottieAnimation preset="briefcase" size={48} />
        <div className="dash-header-copy">
          <h1>Lamaran</h1>
          <p>Pantau status lamaran, tanggal melamar, dan jadwal follow-up.</p>
        </div>
      </div>
      <div className="dash-header-actions">
        <Link className={buttonVariants({ variant: "outline", size: "small" })} href="/lowongan">Pilih lowongan</Link>
      </div>
    </header>
    {query.hasil === "dihapus" && <Notice tone="success">Lamaran dihapus.</Notice>}
    <form action="/lamaran" className="panel form-section stack" key={trackerHref(filters)}>
      <div className="field-grid">
        <div className="field"><label htmlFor="application-query">Cari posisi atau perusahaan</label><input id="application-query" name="q" type="search" maxLength={150} defaultValue={filters.q} /></div>
        <div className="field"><label htmlFor="status-filter">Status</label><select id="status-filter" name="status" defaultValue={filters.status}><option value="">Semua status</option>{Object.entries(statuses).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></div>
        <div className="field"><label htmlFor="application-from">Tanggal melamar dari</label><input id="application-from" type="date" name="dari" min="1900-01-01" max="2100-12-31" defaultValue={filters.dari} /></div>
        <div className="field"><label htmlFor="application-to">Tanggal melamar sampai</label><input id="application-to" type="date" name="sampai" min="1900-01-01" max="2100-12-31" defaultValue={filters.sampai} /></div>
      </div>
      <div className="resume-actions"><Button type="submit" size="small"><Search size={15} /> Terapkan filter</Button><Link className={buttonVariants({ variant: "ghost", size: "small" })} href="/lamaran">Bersihkan filter</Link></div>
    </form>
    {invalidDate && <Notice tone="error">Tanggal sampai harus sama dengan atau setelah tanggal dari.</Notice>}
    {result?.error && <div className="stack"><Notice tone="error">Daftar lamaran belum dapat dimuat.</Notice><RetryButton /></div>}
    {result && !result.error && <section className="stack" aria-label="Daftar lamaran">
      {result.rows.length ? <>
        <div className="panel list-panel">
          <div className="list-panel-bar">
            <span className="job-result-count" role="status">{result.count.toLocaleString("id-ID")} lamaran</span>
            {pages > 1 && <span className="job-result-count">Hal. {filters.halaman}/{pages}</span>}
          </div>
          <div className="list-panel-rows">
            {result.rows.map((row) => <article className="job-card" key={row.id}>
              <div className="job-card-body">
                <div className="tracker-row-title">
                  <h2><Link href={`/lamaran/${row.id}`}>{jobTitle(row.title)}</Link></h2>
                  <span className={`badge ${row.status === "offer" || row.status === "accepted" ? "badge-ok" : row.status === "rejected" ? "badge-err" : ""}`}>{statuses[row.status]}</span>
                </div>
                {row.company && <p>{row.company}</p>}
              </div>
              <div className="job-card-date">
                {row.applied_at && <span>Melamar {formatJobDate(row.applied_at)}</span>}
                {row.follow_up_at && <span>Follow-up {formatJobDate(row.follow_up_at)}</span>}
              </div>
            </article>)}
          </div>
        </div>
        {pages > 1 && <nav className="job-pagination" aria-label="Halaman lamaran">
          {filters.halaman > 1 && <Link className={buttonVariants({ variant: "outline", size: "small" })} href={trackerHref({ ...filters, halaman: filters.halaman - 1 })}>Halaman sebelumnya</Link>}
          <span>Halaman {filters.halaman} dari {pages}</span>
          {filters.halaman < pages && <Link className={buttonVariants({ variant: "outline", size: "small" })} href={trackerHref({ ...filters, halaman: filters.halaman + 1 })}>Halaman berikutnya</Link>}
        </nav>}
      </> : <div className="panel form-section stack"><h2>{filtered ? "Tidak ada hasil" : "Belum ada lamaran"}</h2><p className="field-hint">{filtered ? "Ubah kata kunci atau filter untuk melihat lebih banyak lamaran." : "Buka detail lowongan di Job Inbox dan pilih Catat lamaran."}</p></div>}
    </section>}
  </div>;
}
