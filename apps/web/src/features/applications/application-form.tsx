"use client";

import { Save, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Notice } from "@/components/notice";
import { Button, buttonVariants } from "@/components/ui/button";
import { deleteApplication, saveApplication } from "./actions";
import { statuses, type ApplicationInput } from "./schema";

export function ApplicationForm({ job, id, revision, initial, resumes }: {
  job: string; id?: string; revision?: string; initial: ApplicationInput;
  resumes: { id: string; label: string; is_default: boolean }[];
}) {
  const [version, setVersion] = useState(revision ?? "");
  const [status, setStatus] = useState<{ success?: boolean; error?: string }>({});
  const [pending, startTransition] = useTransition();
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();

  return <section className="panel form-section stack" aria-labelledby="record-heading"><h2 id="record-heading">Catatan lamaran</h2>
    <form className="stack" onSubmit={(event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      form.set("revision", version);
      setStatus({});
      startTransition(async () => {
        try {
          const result = await saveApplication(id ?? null, job, form);
          if ("error" in result) return setStatus(result);
          if (!id) return router.replace(`/lamaran/${result.id}?hasil=ditambah`);
          setVersion(result.revision);
          setStatus({ success: true });
        } catch { setStatus({ error: "Lamaran belum dapat disimpan. Coba lagi." }); }
      });
    }}>
      <fieldset className="field-grid" disabled={pending}>
        <div className="field"><label htmlFor="status">Status lamaran</label><select name="status" id="status" defaultValue={initial.status}>{Object.entries(statuses).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></div>
        <div className="field"><label htmlFor="resume_id">Versi CV</label><select id="resume_id" name="resume_id" defaultValue={initial.resume_id}><option value="">Belum dipilih</option>{resumes.map(({ id, label, is_default }) => <option key={id} value={id}>{label}{is_default ? " · CV utama" : ""}</option>)}</select></div>
        <div className="field"><label htmlFor="applied_at">Tanggal melamar</label><input id="applied_at" name="applied_at" type="date" min="1900-01-01" max="2100-12-31" defaultValue={initial.applied_at} /></div>
        <div className="field"><label htmlFor="follow_up_at">Tanggal follow-up</label><input id="follow_up_at" name="follow_up_at" type="date" min="1900-01-01" max="2100-12-31" defaultValue={initial.follow_up_at} /></div>
        <div className="field field-full"><label htmlFor="application-notes">Catatan lamaran</label><textarea id="application-notes" name="notes" defaultValue={initial.notes} maxLength={5000} rows={4} /></div>
      </fieldset>
      {status.error && <Notice tone="error">{status.error}</Notice>}
      {status.success && <Notice tone="success">Catatan lamaran tersimpan.</Notice>}
      <div className="job-page-heading"><Link href={`/lowongan/${job}`} className={buttonVariants({ variant: "outline", size: "small" })}>Lihat lowongan</Link><div className="resume-actions">
        {id && <Button type="button" variant="ghost" className="resume-delete" disabled={pending} onClick={() => dialog.current?.showModal()}><Trash2 size={17} /> Hapus</Button>}
        <Button type="submit" disabled={pending}><Save size={17} />{pending ? "Memproses…" : "Simpan lamaran"}</Button>
      </div></div>
    </form>
    {id && <dialog className="resume-dialog" ref={dialog} aria-labelledby="delete-application-title"><form method="dialog" className="stack"><h2 id="delete-application-title">Hapus lamaran?</h2><p>Catatan dan riwayat status lamaran ini akan dihapus dari tracker.</p><div className="form-actions">
      <Button type="submit" variant="outline" autoFocus>Batal</Button><Button type="button" onClick={() => {
        dialog.current?.close();
        startTransition(async () => {
          try {
            const result = await deleteApplication(id, version);
            if ("error" in result) setStatus(result);
            else router.replace("/lamaran?hasil=dihapus");
          } catch { setStatus({ error: "Lamaran belum dapat dihapus." }); }
        });
      }}>Hapus lamaran</Button></div></form></dialog>}
  </section>;
}
