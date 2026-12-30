"use client";

import { BriefcaseBusiness, FileText, Save } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";
import { Notice } from "@/components/notice";
import { Button, buttonVariants } from "@/components/ui/button";
import { saveJob, type JobFormState } from "./actions";
import { employmentTypes, experienceLevels, workModes, type JobDraft } from "./schema";

const fields = [
  { name: "source_url", label: "Tautan sumber", type: "url", max: 2000, placeholder: "https://…", wide: true },
  { name: "title", label: "Judul lowongan", max: 160, placeholder: "Misalnya, IT Support" },
  { name: "company", label: "Perusahaan", max: 160 },
  { name: "location", label: "Lokasi", max: 140, placeholder: "Misalnya, Jakarta" },
  { name: "work_mode", label: "Mode kerja", options: workModes },
  { name: "employment_type", label: "Jenis pekerjaan", options: employmentTypes },
  { name: "experience_requirement", label: "Tingkat pengalaman", options: experienceLevels },
  { name: "salary_min", label: "Gaji minimum per bulan (Rp)", max: 12, numeric: true },
  { name: "salary_max", label: "Gaji maksimum per bulan (Rp)", max: 12, numeric: true },
  { name: "date_found", label: "Tanggal ditemukan", type: "date", required: true },
  { name: "date_posted", label: "Tanggal dipublikasikan", type: "date" },
] satisfies ReadonlyArray<{
  name: keyof JobDraft; label: string; type?: "url" | "date"; max?: number; placeholder?: string; wide?: boolean;
  options?: Record<string, string>; numeric?: boolean; required?: boolean;
}>;

export function JobForm({ initial, job }: { initial: JobDraft; job?: { id: string; updatedAt: string } }) {
  const [state, action, pending] = useActionState(saveJob.bind(null, job?.id ?? null), {} as JobFormState);
  const form = state.draft ?? initial;

  return <form action={action} className="stack job-form">
    {job && <input type="hidden" name="revision" value={job.updatedAt} />}
    <section className="panel form-section">
      <div className="section-heading"><span className="section-icon"><BriefcaseBusiness size={19} /></span><div><h2>Informasi lowongan</h2><p>Isi minimal judul atau tautan sumber. Detail yang belum diketahui bisa dilengkapi nanti.</p></div></div>
      <div className="field-grid">
        {fields.map(({ name, label, ...rest }) => {
          const field: { type?: "url" | "date"; max?: number; placeholder?: string; wide?: boolean; options?: Record<string, string>; numeric?: boolean; required?: boolean } = rest;
          const error = state.field === name;
          const attrs = { id: name, name, defaultValue: form[name], "aria-invalid": error, "aria-describedby": error ? "job-form-error" : undefined };
          return <div key={name} className={`field${field.wide ? " field-full" : ""}`}>
            <label htmlFor={name}>{label}</label>
            {field.options ? <select {...attrs}><option value="">Belum diisi</option>{Object.entries(field.options).map(([value, title]) => <option key={value} value={value}>{title}</option>)}</select> :
              <input {...attrs} type={field.type ?? "text"} inputMode={field.numeric ? "numeric" : undefined} pattern={field.numeric ? "[0-9]{0,12}" : undefined} maxLength={field.max} placeholder={field.placeholder} required={field.required} min={field.type === "date" ? "1900-01-01" : undefined} max={field.type === "date" ? "2100-12-31" : undefined} />}
          </div>;
        })}
      </div>
    </section>
    <section className="panel form-section">
      <div className="section-heading"><span className="section-icon"><FileText size={19} /></span><div><h2>Deskripsi dan catatan</h2><p>Salin deskripsi lowongan atau tambahkan catatan pribadi.</p></div></div>
      <div className="stack">
        <div className="field"><label htmlFor="description">Deskripsi lowongan</label><textarea id="description" name="description" rows={7} defaultValue={form.description} maxLength={20_000} aria-describedby="match-description-hint" /><span className="field-hint" id="match-description-hint">Untuk pencocokan, gunakan <code>Keterampilan: Excel, SQL</code> dan <code>Pendidikan: S1</code> di baris terpisah.</span></div>
        <div className="field"><label htmlFor="notes">Catatan pribadi</label><textarea id="notes" name="notes" rows={3} defaultValue={form.notes} maxLength={5000} /></div>
        {!job && <label className="check-field"><input type="checkbox" name="is_saved" defaultChecked={state.marked ?? false} /> Tandai untuk ditinjau lagi</label>}
      </div>
    </section>
    {state.error && <div id="job-form-error"><Notice tone="error">{state.error}</Notice></div>}
    <div className="form-actions"><Link href={job ? `/lowongan/${job.id}` : "/lowongan"} className={buttonVariants({ variant: "ghost" })}>Batal</Link><Button type="submit" disabled={pending}><Save size={17} /> {pending ? "Menyimpan…" : job ? "Simpan perubahan" : "Simpan lowongan"}</Button></div>
  </form>;
}
