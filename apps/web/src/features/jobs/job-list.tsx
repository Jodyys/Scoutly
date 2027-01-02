import { BookmarkCheck, MapPin, Plus, Search } from "lucide-react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import type { JobSummary } from "./data";
import { formatJobDate, inboxHref, jobTitle } from "./format";
import { employmentTypes, experienceLevels, workModes, type JobFilters } from "./schema";

export function JobCard({ job }: { job: JobSummary }) {
  const details = [job.company, job.location].filter(Boolean).join(" · ");
  const monogram = (job.company || job.source_name || "J").trim().slice(0, 1).toUpperCase();
  return <article className="panel job-card">
    <span className="job-monogram" aria-hidden="true">{monogram}</span>
    <div className="job-card-body"><h2><Link href={`/lowongan/${job.id}`}>{jobTitle(job.title)}</Link></h2>
      {details && <p>{details}</p>}
      <div className="job-tags"><span>{job.source_name}</span>{job.work_mode && <span>{workModes[job.work_mode]}</span>}{job.employment_type && <span>{employmentTypes[job.employment_type]}</span>}</div>
    </div>
    <div className="job-card-date"><span><time dateTime={job.date_found}>{formatJobDate(job.date_found)}</time></span>{job.is_saved && <span className="job-marked"><BookmarkCheck size={15} aria-hidden="true" /> Ditandai</span>}</div>
  </article>;
}

export function JobSearchFilters({ filters }: { filters: JobFilters }) {
  const expanded = Boolean(filters.mode || filters.tipe || filters.pengalaman || filters.gajiMin || filters.gajiMax);
  const filterOptions = [
    { key: "mode", label: "Mode kerja", entries: workModes },
    { key: "tipe", label: "Jenis pekerjaan", entries: employmentTypes },
    { key: "pengalaman", label: "Tingkat pengalaman", entries: experienceLevels },
  ] as const;

  return <section className="stack job-filter-panel">
    <nav className="job-tabs" aria-label="Tampilan lowongan">
      <Link href={inboxHref({ ...filters, view: "", halaman: 1 })} aria-current={filters.view ? undefined : "page"}>Semua</Link>
      <Link href={inboxHref({ ...filters, view: "saved", halaman: 1 })} aria-current={filters.view === "saved" ? "page" : undefined}>Ditandai</Link>
    </nav>
    <form action="/lowongan" className="stack">
      {filters.view && <input type="hidden" name="view" value={filters.view} />}
      <div className="search-pill-bar">
        <div className="search-pill-form">
          <Search size={17} aria-hidden="true" style={{ color: "var(--muted-foreground)", flexShrink: 0 }} />
          <input type="search" id="q" name="q" defaultValue={filters.q} placeholder="Cari posisi, perusahaan, atau skill..." maxLength={150} aria-label="Cari lowongan" />
          <button type="submit">Cari</button>
        </div>
      </div>
      <details className="job-advanced" open={expanded}>
        <summary>Filter lanjutan {filters.lokasi ? `· ${filters.lokasi}` : ""}</summary>
        <div className="panel form-section stack" style={{ marginTop: "0.65rem" }}>
          <div className="field-grid">
            <div className="field"><label htmlFor="lokasi">Lokasi</label><div className="input-icon"><MapPin size={17} aria-hidden="true" /><input id="lokasi" name="lokasi" defaultValue={filters.lokasi} placeholder="Kota atau wilayah" maxLength={140} /></div></div>
            {filterOptions.map(({ key, label, entries }) => <div className="field" key={key}><label htmlFor={key}>{label}</label><select name={key} id={key} defaultValue={filters[key]}><option value="">Semua</option>{Object.entries(entries).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></div>)}
            <div className="field"><label htmlFor="gajiMin">Gaji min (Rp)</label><input id="gajiMin" name="gajiMin" defaultValue={filters.gajiMin} inputMode="numeric" pattern="[0-9]{0,12}" maxLength={12} /></div>
            <div className="field"><label htmlFor="gajiMax">Gaji maks (Rp)</label><input id="gajiMax" name="gajiMax" defaultValue={filters.gajiMax} inputMode="numeric" pattern="[0-9]{0,12}" maxLength={12} /></div>
          </div>
          <div className="job-filter-actions">
            <Button type="submit" size="small"><Search size={15} /> Terapkan</Button>
            <Link href={inboxHref({ view: filters.view })} className={buttonVariants({ variant: "ghost", size: "small" })}>Reset</Link>
          </div>
        </div>
      </details>
    </form>
  </section>;
}

export function AddJobLink() {
  return <Link href="/lowongan/tambah" className={buttonVariants()}><Plus size={18} aria-hidden="true" /> Tambah lowongan</Link>;
}
