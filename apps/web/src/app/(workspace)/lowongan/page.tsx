import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LottieAnimation } from "@/components/lottie-animation";
import { Notice } from "@/components/notice";
import { RetryButton } from "@/components/retry-button";
import { buttonVariants } from "@/components/ui/button";
import { jobPageSize, listJobs } from "@/features/jobs/data";
import { inboxHref } from "@/features/jobs/format";
import { AddJobLink, JobCard, JobSearchFilters } from "@/features/jobs/job-list";
import { readJobFilters } from "@/features/jobs/schema";

export const metadata: Metadata = { title: "Jobs" };

export default async function JobInboxPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const filters = readJobFilters(query);
  const badSalary = filters.gajiMin && filters.gajiMax && Number(filters.gajiMin) > Number(filters.gajiMax);
  const result = badSalary ? null : await listJobs(filters);
  if (filters.halaman > 1 && result?.error?.code === "PGRST103") redirect(inboxHref({ ...filters, halaman: 1 }));
  const pages = Math.max(1, Math.ceil((result?.count ?? 0) / jobPageSize));
  if (result && !result.error && filters.halaman > pages) redirect(inboxHref({ ...filters, halaman: pages }));
  const filtered = Boolean(filters.q || filters.lokasi || filters.mode || filters.tipe || filters.pengalaman || filters.gajiMin || filters.gajiMax);

  return <div className="stack job-page">
    <header className="dash-header">
      <div className="dashboard-hero-row">
        <LottieAnimation preset="spark" size={50} />
        <div className="dash-header-copy">
          <h1>Jobs</h1>
          <p>Cari, filter, dan evaluasi kecocokan lowongan.</p>
        </div>
      </div>
      <div className="dash-header-actions"><AddJobLink /></div>
    </header>
    {query.hasil === "dihapus" && <Notice tone="success">Lowongan dihapus.</Notice>}
    <JobSearchFilters key={inboxHref(filters)} filters={filters} />
    {badSalary && <Notice tone="error">Gaji maksimum harus sama dengan atau di atas minimum.</Notice>}
    {result?.error && <div className="stack"><Notice tone="error">Daftar lowongan belum dapat dimuat.</Notice><RetryButton /></div>}
    {result && !result.error && <section className="stack" aria-label="Hasil pencarian">
      {result.jobs.length ? <>
        <div className="panel list-panel">
          <div className="list-panel-bar">
            <span className="job-result-count" role="status">{result.count.toLocaleString("id-ID")} lowongan</span>
            {pages > 1 && <span className="job-result-count">Hal. {filters.halaman}/{pages}</span>}
          </div>
          <div className="list-panel-rows">
            {result.jobs.map((job) => <JobCard key={job.id} job={job} />)}
          </div>
        </div>
        {pages > 1 && <nav className="job-pagination" aria-label="Halaman lowongan">
          {filters.halaman > 1 && <Link className={buttonVariants({ variant: "outline", size: "small" })} href={inboxHref({ ...filters, halaman: filters.halaman - 1 })}>Halaman sebelumnya</Link>}
          <span>Halaman {filters.halaman} dari {pages}</span>
          {filters.halaman < pages && <Link className={buttonVariants({ variant: "outline", size: "small" })} href={inboxHref({ ...filters, halaman: filters.halaman + 1 })}>Halaman berikutnya</Link>}
        </nav>}
      </> : <div className="panel form-section stack"><h2>{filtered ? "Tidak ada hasil" : filters.view ? "Belum ada yang ditandai" : "Belum ada lowongan"}</h2>
        <p className="field-hint">{filtered ? "Ubah kata kunci atau bersihkan filter untuk melihat lebih banyak lowongan." : filters.view ? "Buka detail lowongan dan pilih Tandai lowongan untuk menyimpannya di sini." : "Tambahkan lowongan pertama dengan menempel tautan atau mengisi detailnya."}</p>
        {filtered ? <Link href={inboxHref({ view: filters.view })} className={buttonVariants({ variant: "outline", size: "small" })}>Lihat tanpa filter</Link> : filters.view ?
          <Link href="/lowongan" className={buttonVariants({ variant: "outline", size: "small" })}>Lihat semua lowongan</Link> : null}
      </div>}
    </section>}
  </div>;
}
