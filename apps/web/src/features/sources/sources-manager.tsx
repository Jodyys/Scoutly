"use client";

import { useState, useTransition } from "react";
import { Play, Plus, Power, Radar, RefreshCw, Trash2 } from "lucide-react";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { addPresetSource, createJobSource, deleteJobSource, scanAllEnabledSources, scanJobSourceNow, toggleJobSource } from "./actions";
import { APPLY_POLICIES, SOURCE_KINDS, SOURCE_PRESETS, type CollectorEventRow, type JobSourceRow } from "./schema";

function formatDateTime(iso: string | null) {
  if (!iso) return "Belum pernah dipindai";
  return new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}

export function SourcesManager({ sources, events }: { sources: JobSourceRow[]; events: CollectorEventRow[] }) {
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);

  const existingNames = new Set(sources.map((s) => s.name.toLowerCase()));

  const handleAddPreset = (presetId: string, name: string) => {
    setNotice(null);
    setBusyId(presetId);
    startTransition(async () => {
      try {
        const res = await addPresetSource(presetId);
        if (res.error) setNotice({ tone: "error", text: res.error });
        else setNotice({ tone: "success", text: `${name} ditambahkan. Klik "Pindai" untuk mulai mengambil lowongan.` });
      } catch {
        setNotice({ tone: "error", text: "Gagal menambahkan preset sumber." });
      } finally {
        setBusyId(null);
      }
    });
  };

  const handleCreate = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    setNotice(null);
    setBusyId("create");
    startTransition(async () => {
      try {
        const res = await createJobSource(form);
        if (res.error) setNotice({ tone: "error", text: res.error });
        else {
          formEl.reset();
          setNotice({ tone: "success", text: "Sumber lowongan baru berhasil disimpan." });
        }
      } catch {
        setNotice({ tone: "error", text: "Gagal menyimpan sumber lowongan." });
      } finally {
        setBusyId(null);
      }
    });
  };

  const handleScanOne = (source: JobSourceRow) => {
    setNotice(null);
    setBusyId(source.id);
    startTransition(async () => {
      try {
        const res = await scanJobSourceNow(source.id);
        if (res.error) setNotice({ tone: "error", text: res.error });
        else if (res.summary) {
          const s = res.summary;
          setNotice({
            tone: s.status === "ok" ? "success" : "error",
            text: s.status === "ok"
              ? `${s.sourceName}: ${s.inserted} baru, ${s.duplicates} duplikat${s.filtered ? `, ${s.filtered} dilewati (tidak sesuai profil)` : ""} (${s.fetched} dipindai).`
              : `${s.sourceName}: ${s.error ?? "Gagal dipindai."}`,
          });
        }
      } catch {
        setNotice({ tone: "error", text: "Pemindaian gagal karena masalah koneksi." });
      } finally {
        setBusyId(null);
      }
    });
  };

  const handleScanAll = () => {
    setNotice(null);
    setBusyId("scan-all");
    startTransition(async () => {
      try {
        const res = await scanAllEnabledSources();
        if (res.error) setNotice({ tone: "error", text: res.error });
        else if (res.summaries) {
          const totalNew = res.summaries.reduce((acc, s) => acc + s.inserted, 0);
          const totalDup = res.summaries.reduce((acc, s) => acc + s.duplicates, 0);
          const failed = res.summaries.filter((s) => s.status !== "ok").length;
          setNotice({
            tone: failed > 0 ? "error" : "success",
            text: `Pemindaian ${res.summaries.length} sumber selesai: ${totalNew} baru, ${totalDup} duplikat${failed ? `, ${failed} gagal` : ""}.`,
          });
        }
      } catch {
        setNotice({ tone: "error", text: "Gagal menjalankan pemindaian massal." });
      } finally {
        setBusyId(null);
      }
    });
  };

  const handleToggle = (source: JobSourceRow) => {
    setNotice(null);
    setBusyId(source.id);
    startTransition(async () => {
      const res = await toggleJobSource(source.id, !source.enabled);
      if (res.error) setNotice({ tone: "error", text: res.error });
      setBusyId(null);
    });
  };

  const handleDelete = (source: JobSourceRow) => {
    setNotice(null);
    setBusyId(source.id);
    startTransition(async () => {
      const res = await deleteJobSource(source.id);
      if (res.error) setNotice({ tone: "error", text: res.error });
      else setNotice({ tone: "success", text: `${source.name} dihapus.` });
      setBusyId(null);
    });
  };

  return (
    <div className="stack">
      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      <section className="panel form-section">
        <div className="section-heading">
          <span className="section-icon"><Radar size={19} /></span>
          <div>
            <h2>Sumber Publik Resmi (1-Klik)</h2>
            <p>Tambahkan feed RSS atau API publik yang diizinkan, lalu klik Pindai untuk mengisi Job Pipeline otomatis dengan deduplikasi.</p>
          </div>
        </div>
        <div className="grid-two">
          {SOURCE_PRESETS.map((preset) => {
            const added = existingNames.has(preset.name.toLowerCase());
            return (
              <div key={preset.id} className="panel" style={{ padding: "14px 16px", display: "grid", gap: "8px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                  <strong>{preset.name}</strong>
                  <span className="badge">{preset.kind.toUpperCase()}</span>
                </div>
                <p style={{ margin: 0, fontSize: "0.875rem", opacity: 0.8 }}>{preset.description}</p>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "4px" }}>
                  <span style={{ fontSize: "0.78rem", opacity: 0.7 }}>Interval: {preset.scan_interval_minutes} mnt · {preset.policy}</span>
                  <Button
                    type="button"
                    variant={added ? "outline" : "default"}
                    disabled={pending || added}
                    onClick={() => handleAddPreset(preset.id, preset.name)}
                  >
                    <Plus size={15} /> {added ? "Terpasang" : busyId === preset.id ? "Menambahkan…" : "Tambah"}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel form-section">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
          <div>
            <h2 style={{ margin: 0 }}>Daftar Sumber Aktif ({sources.length})</h2>
            <p style={{ margin: "4px 0 0", opacity: 0.75, fontSize: "0.875rem" }}>Pantau status collector, kebijakan lamaran, dan hasil deduplikasi.</p>
          </div>
          <Button type="button" disabled={pending || sources.filter((s) => s.enabled && s.kind !== "manual").length === 0} onClick={handleScanAll}>
            <RefreshCw size={15} /> {busyId === "scan-all" ? "Memindai semua…" : "Pindai Semua Aktif"}
          </Button>
        </div>

        {sources.length === 0 ? (
          <Notice>Belum ada sumber lowongan. Pilih salah satu preset di atas atau tambahkan RSS/API kustom di bawah.</Notice>
        ) : (
          <div className="stack">
            {sources.map((src) => (
              <div key={src.id} className="panel" style={{ padding: "14px 16px", display: "grid", gap: "8px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", flexWrap: "wrap" }}>
                  <div style={{ display: "grid", gap: "4px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <strong>{src.name}</strong>
                      <span className="badge">{src.kind.toUpperCase()}</span>
                      <span className="badge">{src.policy}</span>
                      <span className="badge">{src.enabled ? "Aktif" : "Dijeda"}</span>
                      {src.last_status && <span className="badge">Status: {src.last_status}</span>}
                    </div>
                    {src.base_url && <code style={{ fontSize: "0.78rem", opacity: 0.75, wordBreak: "break-all" }}>{src.base_url}</code>}
                    <p style={{ margin: 0, fontSize: "0.82rem", opacity: 0.75 }}>
                      {src.job_count ?? 0} lowongan tersimpan · Interval {src.scan_interval_minutes} mnt · Terakhir: {formatDateTime(src.last_scanned_at)}
                    </p>
                    {src.last_error && <p style={{ margin: 0, fontSize: "0.82rem", color: "#ef4444" }}>Error terakhir: {src.last_error}</p>}
                  </div>
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    {src.kind !== "manual" && (
                      <Button type="button" disabled={pending} onClick={() => handleScanOne(src)}>
                        <Play size={14} /> {busyId === src.id ? "Memindai…" : "Pindai"}
                      </Button>
                    )}
                    <Button type="button" variant="outline" disabled={pending} onClick={() => handleToggle(src)}>
                      <Power size={14} /> {src.enabled ? "Jeda" : "Aktifkan"}
                    </Button>
                    <Button type="button" variant="ghost" disabled={pending} onClick={() => handleDelete(src)} aria-label={`Hapus ${src.name}`}>
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="panel form-section">
        <h2 style={{ margin: 0 }}>Tambah Sumber RSS / JSON API Kustom</h2>
        <form className="stack" onSubmit={handleCreate}>
          <div className="grid-two">
            <div className="field">
              <label htmlFor="src-name">Nama sumber</label>
              <input id="src-name" name="name" required placeholder="Contoh: HN Hiring RSS" disabled={pending} />
            </div>
            <div className="field">
              <label htmlFor="src-kind">Tipe sumber</label>
              <select id="src-kind" name="kind" defaultValue="rss" disabled={pending}>
                {SOURCE_KINDS.map((k) => <option key={k} value={k}>{k.toUpperCase()}</option>)}
              </select>
            </div>
          </div>
          <div className="field">
            <label htmlFor="src-url">URL Feed / API (HTTPS publik)</label>
            <input id="src-url" name="base_url" type="url" placeholder="https://example.com/jobs.rss" disabled={pending} />
          </div>
          <div className="grid-two">
            <div className="field">
              <label htmlFor="src-policy">Kebijakan lamaran</label>
              <select id="src-policy" name="policy" defaultValue="ASSISTED_APPLY" disabled={pending}>
                {APPLY_POLICIES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="src-interval">Interval pemindaian (menit)</label>
              <input id="src-interval" name="scan_interval_minutes" type="number" min={5} max={1440} defaultValue={60} disabled={pending} />
            </div>
          </div>
          <label className="check-field">
            <input name="enabled" type="checkbox" defaultChecked disabled={pending} /> Aktifkan pemindaian terjadwal
          </label>
          <Button type="submit" disabled={pending}>{busyId === "create" ? "Menyimpan…" : "Simpan Sumber"}</Button>
        </form>
      </section>

      <section className="panel form-section">
        <h2 style={{ margin: 0 }}>Riwayat Aktivitas Collector</h2>
        {events.length === 0 ? (
          <p style={{ margin: 0, opacity: 0.75, fontSize: "0.875rem" }}>Belum ada aktivitas pemindaian.</p>
        ) : (
          <div className="stack">
            {events.map((ev) => (
              <div key={ev.id} style={{ display: "flex", justifyContent: "space-between", gap: "12px", borderBottom: "1px solid var(--border, rgba(255,255,255,0.08))", paddingBottom: "8px", fontSize: "0.85rem" }}>
                <span><strong>[{ev.level.toUpperCase()}]</strong> {ev.message}</span>
                <span style={{ opacity: 0.65, whiteSpace: "nowrap" }}>{formatDateTime(ev.created_at)}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
