"use client";

import { Bookmark, BookmarkCheck, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { bookmarkJob, deleteJob } from "./actions";

export function JobControls({ id, saved, updatedAt, title }: { id: string; saved: boolean; updatedAt: string; title: string }) {
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<{ error?: string; success?: string }>({});
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const BookmarkIcon = saved ? BookmarkCheck : Bookmark;

  return <div className="stack job-controls">
    <div className="resume-actions">
      <Button variant="outline" size="small" disabled={pending} onClick={() => startTransition(async () => {
        try { setStatus(await bookmarkJob(id, !saved)); }
        catch { setStatus({ error: "Penanda lowongan belum bisa diubah." }); }
      })}><BookmarkIcon size={16} />{saved ? "Hapus tanda" : "Tandai lowongan"}</Button>
      <Button size="small" variant="ghost" className="resume-delete" disabled={pending} onClick={() => dialog.current?.showModal()}><Trash2 size={16} /> Hapus</Button>
    </div>
    {status.error && <Notice tone="error">{status.error}</Notice>}
    {status.success && <Notice tone="success">{status.success}</Notice>}
    <dialog ref={dialog} className="resume-dialog" aria-labelledby="delete-job-title"><form method="dialog" className="stack">
      <h2 id="delete-job-title">Hapus lowongan?</h2><p>Lowongan {title} dan catatannya akan dihapus dari Job Inbox.</p>
      <div className="form-actions"><Button variant="outline" type="submit" autoFocus>Batal</Button><Button type="button" onClick={() => {
        dialog.current?.close();
        startTransition(async () => {
          try {
            const result = await deleteJob(id, updatedAt);
            if ("error" in result) setStatus(result);
            else router.replace("/lowongan?hasil=dihapus");
          } catch { setStatus({ error: "Lowongan belum bisa dihapus." }); }
        });
      }}>Hapus lowongan</Button></div>
    </form></dialog>
  </div>;
}
