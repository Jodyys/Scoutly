"use client";

import { useState, useTransition } from "react";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { saveWhatsAppPreferences } from "./actions";

export function WhatsAppForm({ enabled, phone }: { enabled: boolean; phone: string | null }) {
  const [result, setResult] = useState<{ success?: boolean; error?: string }>({});
  const [pending, startTransition] = useTransition();
  return <form className="stack" onSubmit={(event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setResult({});
    startTransition(async () => {
      try { setResult(await saveWhatsAppPreferences(form)); }
      catch { setResult({ error: "Koneksi terputus. Coba simpan kembali." }); }
    });
  }}>
    <label className="check-field"><input name="enabled" type="checkbox" role="switch" defaultChecked={enabled} disabled={pending} /> Aktifkan draf WhatsApp untuk follow-up</label>
    <div className="field"><label htmlFor="whatsapp-phone">Nomor WhatsApp tujuan</label><input id="whatsapp-phone" name="phone" type="tel" defaultValue={phone ? `+${phone}` : ""} maxLength={32} placeholder="08… atau +62…" disabled={pending} /></div>
    {result.error && <Notice tone="error">{result.error}</Notice>}
    {result.success && <Notice tone="success">Pengaturan WhatsApp tersimpan.</Notice>}
    <Button type="submit" disabled={pending}>{pending ? "Menyimpan…" : "Simpan pengaturan WhatsApp"}</Button>
  </form>;
}
