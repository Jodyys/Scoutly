"use client";

import { useState, useTransition } from "react";
import { Send } from "lucide-react";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { saveTelegramPreferences, sendTelegramTestAction } from "./actions";

export function TelegramForm({ enabled, minimum_score, configured }: { enabled: boolean; minimum_score: number; configured: boolean }) {
  const [result, setResult] = useState<{ success?: string; error?: string }>({});
  const [pending, startTransition] = useTransition();

  const handleTest = () => {
    setResult({});
    startTransition(async () => {
      try {
        const res = await sendTelegramTestAction();
        if (res.error) setResult({ error: res.error });
        else setResult({ success: "Pesan tes berhasil dikirim ke Telegram Anda." });
      } catch {
        setResult({ error: "Koneksi terputus saat menguji bot Telegram." });
      }
    });
  };

  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setResult({});
        startTransition(async () => {
          try {
            const res = await saveTelegramPreferences(form);
            if (res.error) setResult({ error: res.error });
            else setResult({ success: "Pengaturan Telegram tersimpan." });
          } catch {
            setResult({ error: "Koneksi terputus. Coba simpan kembali." });
          }
        });
      }}
    >
      {!configured && <Notice>Bot Telegram belum dikonfigurasi untuk akun ini.</Notice>}
      <label className="check-field">
        <input name="enabled" type="checkbox" role="switch" defaultChecked={enabled && configured} disabled={pending || !configured} /> Aktifkan notifikasi Telegram
      </label>
      <div className="field">
        <label htmlFor="telegram-score">Skor kecocokan minimum (%)</label>
        <input id="telegram-score" name="minimum_score" type="number" min={1} max={100} required defaultValue={minimum_score} disabled={pending || !configured} />
      </div>
      <p className="field-hint">
        Webhook dua arah: <code>/api/telegram/webhook</code> (perintah: <code>/status</code>, <code>/jobs</code>, <code>/matches</code>, <code>/applications</code>, <code>/pause</code>, <code>/resume</code> + tombol inline).
      </p>
      {result.error && <Notice tone="error">{result.error}</Notice>}
      {result.success && <Notice tone="success">{result.success}</Notice>}
      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
        <Button type="submit" disabled={pending || !configured}>{pending ? "Menyimpan…" : "Simpan pengaturan Telegram"}</Button>
        <Button type="button" variant="outline" disabled={pending || !configured} onClick={handleTest}>
          <Send size={15} /> Kirim Pesan Tes
        </Button>
      </div>
    </form>
  );
}
