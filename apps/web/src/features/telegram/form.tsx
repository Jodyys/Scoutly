"use client";

import { useState, useTransition } from "react";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { saveTelegramPreferences } from "./actions";

export function TelegramForm({ enabled, minimum_score, configured }: { enabled: boolean; minimum_score: number; configured: boolean }) {
  const [result, setResult] = useState<{ success?: boolean; error?: string }>({});
  const [pending, startTransition] = useTransition();
  return <form className="stack" onSubmit={(event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setResult({});
    startTransition(async () => {
      try { setResult(await saveTelegramPreferences(form)); }
      catch { setResult({ error: "Koneksi terputus. Coba simpan kembali." }); }
    });
  }}>
    {!configured && <Notice>Bot Telegram belum dikonfigurasi untuk akun ini.</Notice>}
    <label className="check-field"><input name="enabled" type="checkbox" role="switch" defaultChecked={enabled && configured} disabled={pending || !configured} /> Aktifkan notifikasi Telegram</label>
    <div className="field"><label htmlFor="telegram-score">Skor kecocokan minimum (%)</label><input id="telegram-score" name="minimum_score" type="number" min={1} max={100} required defaultValue={minimum_score} disabled={pending || !configured} /></div>
    {result.error && <Notice tone="error">{result.error}</Notice>}
    {result.success && <Notice tone="success">Pengaturan Telegram tersimpan.</Notice>}
    <Button type="submit" disabled={pending || !configured}>{pending ? "Menyimpan…" : "Simpan pengaturan Telegram"}</Button>
  </form>;
}
