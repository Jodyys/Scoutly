"use client";

import { Download, FileText, ScanText, Star, Trash2, Upload } from "lucide-react";
import Link from "next/link";
import { useActionState, useRef, useState, useTransition } from "react";
import { Notice } from "@/components/notice";
import { Button, buttonVariants } from "@/components/ui/button";
import { applyResumeSuggestions, changeDefaultResume, removeResume, retryResumeCleanup, reviewResume, saveResume, type ResumeState } from "./actions";
import type { Resume } from "./data";
import { maxResumeSize } from "./file";

function Feedback({ state }: { state: ResumeState }) {
  return <>{state.error && <Notice tone="error">{state.error}</Notice>}{state.success && <Notice tone="success">{state.success}</Notice>}{state.warning && <Notice>{state.warning}</Notice>}</>;
}

function UploadForm({ resume }: { resume?: Resume }) {
  const [state, action, pending] = useActionState(saveResume.bind(null, resume?.id ?? null, resume?.label ?? ""), {} as ResumeState);
  const input = useRef<HTMLInputElement>(null);
  const validateSize = (field: HTMLInputElement) => {
    field.setCustomValidity((field.files?.[0]?.size ?? 0) > maxResumeSize ? "Ukuran PDF maksimal 3 MB." : "");
  };

  return <form action={action} className="stack resume-upload">
    <div className="field"><label htmlFor={`label-${resume?.id ?? "new"}`}>Label versi</label><input id={`label-${resume?.id ?? "new"}`} name="label" defaultValue={resume?.label} placeholder="Misalnya, IT Support" maxLength={100} required /></div>
    <div className="field resume-drop" onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
      event.preventDefault();
      if (!pending && input.current && event.dataTransfer.files.length === 1) {
        input.current.files = event.dataTransfer.files;
        validateSize(input.current);
      }
    }}>
      <label htmlFor={`pdf-${resume?.id ?? "new"}`}>{resume ? "PDF pengganti" : "File PDF"}</label>
      <input id={`pdf-${resume?.id ?? "new"}`} name="pdf" ref={input} type="file" accept=".pdf,application/pdf" disabled={pending} onChange={(event) => validateSize(event.currentTarget)} required />
      <span className="field-hint">Pilih atau seret satu PDF. Maksimal 3 MB.</span>
    </div>
    <Button type="submit" disabled={pending}><Upload size={17} />{pending ? "Menyimpan…" : resume ? "Simpan pengganti" : "Unggah CV"}</Button>
    <Feedback state={state} />
  </form>;
}

type Review = Exclude<Awaited<ReturnType<typeof reviewResume>>, { error: string }>;

function ReviewPanel({ result }: { result: Review }) {
  const [selected, setSelected] = useState({ phone: false, linkedinUrl: false });
  const [state, setState] = useState<ResumeState>({});
  const [pending, startTransition] = useTransition();

  return <div className="stack resume-review">
    <h3>Hasil ekstraksi PDF</h3>
    {result.text ? <pre>{result.text}</pre> : <Notice>PDF ini tidak memiliki teks yang bisa dibaca. File mungkin berupa pindaian.</Notice>}
    {result.truncated && <p className="field-hint">Hasil dibatasi hingga 25 halaman atau 20.000 karakter.</p>}
    {(result.phone || result.linkedinUrl) && (result.canApply ? <form className="stack" onSubmit={(event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      startTransition(async () => {
        try {
          const response = await applyResumeSuggestions({ phone: selected.phone ? form.get("phone") : "", linkedinUrl: selected.linkedinUrl ? form.get("linkedinUrl") : "" });
          setState(response);
          if (response.success) setSelected({ phone: false, linkedinUrl: false });
        } catch { setState({ error: "Saran belum tersimpan. Coba lagi." }); }
      });
    }}>
      <p className="field-hint">Centang saran yang ingin dimasukkan ke kolom profil yang masih kosong. Periksa dan edit nilainya dulu.</p>
      {([ ["phone", "Nomor telepon"], ["linkedinUrl", "URL LinkedIn"] ] as const).map(([name, label]) => result[name] && <div className="resume-suggestion" key={name}>
        <label className="check-field"><input type="checkbox" checked={selected[name]} onChange={(event) => setSelected({ ...selected, [name]: event.target.checked })} /> {label}</label>
        <div className="field"><input name={name} aria-label={`Edit ${label.toLowerCase()}`} defaultValue={result[name]} maxLength={name === "phone" ? 32 : 500} /></div>
      </div>)}
      <Button size="small" type="submit" disabled={pending || (!selected.phone && !selected.linkedinUrl)}>{pending ? "Menyimpan…" : "Konfirmasi dan simpan ke profil"}</Button>
      <Feedback state={state} />
    </form> : <Link className={buttonVariants({ variant: "outline", size: "small" })} href="/profil">Isi profil dasar untuk memakai saran</Link>)}
  </div>;
}

function ResumeCard({ resume, report }: { resume: Resume; report: (state: ResumeState) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, startTransition] = useTransition();
  const [review, setReview] = useState<{ content: Review; uploadedAt: string } | null>(null);
  const [reviewError, setReviewError] = useState<ResumeState>({});
  const [reviewVersion, setReviewVersion] = useState(0);

  function run(operation: () => Promise<ResumeState>) {
    startTransition(async () => {
      try { report(await operation()); }
      catch { report({ error: "Aksi belum berhasil. Coba lagi." }); }
    });
  }

  return <article className="panel form-section stack">
    <div className="resume-summary"><span className="section-icon"><FileText size={19} /></span><div><h2>{resume.label}</h2><p>{resume.file_name} · {new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(resume.file_size / 1024)} KB</p><p>Diunggah {new Date(resume.uploaded_at).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" })}</p></div>{resume.is_default && <span className="resume-badge"><Star size={14} /> CV utama</span>}</div>
    <div className="resume-actions">
      <a href={`/cv/${resume.id}/unduh`} className={buttonVariants({ variant: "outline", size: "small" })}><Download size={16} /> Unduh PDF</a>
      <Button variant="outline" size="small" disabled={pending} onClick={() => {
        setReview(null);
        setReviewError({});
        startTransition(async () => {
          try {
            const result = await reviewResume(resume.id);
            if ("error" in result) setReviewError(result);
            else { setReview({ content: result, uploadedAt: resume.uploaded_at }); setReviewVersion((version) => version + 1); }
          } catch { setReviewError({ error: "Ekstraksi belum berhasil. Coba lagi." }); }
        });
      }}><ScanText size={16} /> {pending ? "Memproses…" : "Ekstrak teks"}</Button>
      {!resume.is_default && <Button variant="outline" size="small" disabled={pending} onClick={() => run(() => changeDefaultResume(resume.id))}><Star size={16} /> Jadikan CV utama</Button>}
      <Button variant="ghost" size="small" disabled={pending} className="resume-delete" onClick={() => dialog.current?.showModal()}><Trash2 size={16} /> Hapus</Button>
    </div>
    <Feedback state={reviewError} />
    {review?.uploadedAt === resume.uploaded_at && <ReviewPanel key={reviewVersion} result={review.content} />}
    <details className="resume-replace"><summary>Ganti PDF</summary><UploadForm resume={resume} /></details>
    <dialog ref={dialog} className="resume-dialog" aria-labelledby={`hapus-${resume.id}`}><form method="dialog" className="stack">
      <h2 id={`hapus-${resume.id}`}>Hapus CV?</h2><p>PDF dan catatan untuk {resume.label} akan dihapus.</p>
      <div className="form-actions"><Button variant="outline" type="submit" autoFocus>Batal</Button><Button onClick={() => { dialog.current?.close(); run(() => removeResume(resume.id)); }}>Hapus CV</Button></div>
    </form></dialog>
  </article>;
}

export function ResumeManager({ resumes, cleanupPending }: { resumes: Resume[]; cleanupPending: boolean }) {
  const [status, setStatus] = useState<ResumeState>({});
  const [pending, startTransition] = useTransition();

  return <div className="stack">
    <section className="panel form-section"><div className="section-heading"><span className="section-icon"><Upload size={19} /></span><div><h2>Unggah CV</h2><p>Gunakan label yang memudahkan Anda memilih CV saat melamar.</p></div></div><UploadForm /></section>
    <Feedback state={status} />
    {cleanupPending && <div className="stack"><Notice>Ada file CV lama yang masih menunggu penghapusan.</Notice><Button variant="outline" size="small" disabled={pending} onClick={() => startTransition(async () => {
      try { setStatus(await retryResumeCleanup()); } catch { setStatus({ error: "Penghapusan belum berhasil. Coba lagi." }); }
    })}>{pending ? "Membersihkan…" : "Coba hapus file lama lagi"}</Button></div>}
    <section className="stack" aria-label="Daftar CV">
      {resumes.length ? resumes.map((resume) => <ResumeCard key={resume.id} resume={resume} report={setStatus} />) : <div className="panel form-section"><h2>Belum ada CV</h2><p className="field-hint">Unggah PDF pertama untuk menyimpan satu versi CV di sini.</p></div>}
    </section>
  </div>;
}
