"use client";

import { useState, useTransition } from "react";
import { Save } from "lucide-react";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { employmentTypes, experienceLevels, workModes } from "@/features/jobs/schema";
import { saveJobPreferences } from "./actions";
import { matchWeights, type Preferences, type WeightKey } from "./preferences";

export function PreferencesForm({ preferences, initialRevision }: { preferences: Preferences; initialRevision: string | null }) {
  const [revision, setRevision] = useState(initialRevision ?? "");
  const [result, setResult] = useState<{ error?: string; success?: boolean }>({});
  const [pending, startTransition] = useTransition();
  const lists = { keywords: "Posisi yang dicari", required_keywords: "Kata kunci wajib", excluded_keywords: "Kata kunci yang dihindari", locations: "Lokasi yang diinginkan" } as const;

  return <form className="stack" onSubmit={(event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setResult({});
    startTransition(async () => {
      try {
        const result = await saveJobPreferences(form);
        setResult(result);
        if (result.revision) setRevision(result.revision);
      } catch { setResult({ error: "Preferensi belum dapat disimpan. Coba lagi." }); }
    });
  }}>
    <input type="hidden" name="revision" value={revision} />
    <fieldset className="stack" disabled={pending}>
      <section className="panel form-section stack"><h2>Lowongan yang diinginkan</h2><p className="field-hint">Pisahkan beberapa entri dengan koma.</p>
        <div className="field-grid">{(Object.entries(lists) as [keyof typeof lists, string][]).map(([name, label]) => <div className="field" key={name}><label htmlFor={name}>{label}</label><input name={name} id={name} defaultValue={preferences[name].join(", ")} maxLength={3060} /></div>)}</div>
        <div className="field-grid">
          <fieldset className="choice-field"><legend>Mode kerja</legend>{Object.entries(workModes).map(([value, text]) => <label className="check-field" key={value}><input type="checkbox" name="work_modes" value={value} defaultChecked={preferences.work_modes.some((mode) => mode === value)} />{text}</label>)}</fieldset>
          <fieldset className="choice-field"><legend>Jenis pekerjaan</legend>{Object.entries(employmentTypes).map(([value, text]) => <label className="check-field" key={value}><input type="checkbox" name="employment_types" value={value} defaultChecked={preferences.employment_types.some((type) => type === value)} />{text}</label>)}</fieldset>
        </div>
        <div className="field-grid">
          <div className="field"><label htmlFor="experience_level">Target pengalaman</label><select name="experience_level" id="experience_level" defaultValue={preferences.experience_level ?? ""}><option value="">Ikuti profil kandidat</option>{Object.entries(experienceLevels).filter(([value]) => value !== "any").map(([value, text]) => <option value={value} key={value}>{text}</option>)}</select></div>
          <div className="field"><label htmlFor="min_salary">Gaji minimum per bulan (Rp)</label><input name="min_salary" id="min_salary" defaultValue={preferences.min_salary ?? ""} inputMode="numeric" pattern="[0-9]{0,12}" maxLength={12} /></div>
          <div className="field"><label htmlFor="max_salary">Gaji maksimum per bulan (Rp)</label><input name="max_salary" id="max_salary" defaultValue={preferences.max_salary ?? ""} inputMode="numeric" pattern="[0-9]{0,12}" maxLength={12} /></div>
        </div>
      </section>
      <section className="panel form-section stack"><h2>Bobot pencocokan</h2><p className="field-hint">Setel bobot ke 0 untuk menonaktifkan kriteria. Skor memakai perbandingan bobot yang memiliki data. Gaji ditampilkan sebagai informasi terpisah.</p>
        <div className="field-grid">{(Object.keys(matchWeights) as WeightKey[]).map((name) => <div className="field" key={name}><label htmlFor={name}>{matchWeights[name].label}</label><input id={name} name={name} type="number" min="0" max="100" step="1" defaultValue={preferences[name]} required /></div>)}</div>
      </section>
    </fieldset>
    {result.error && <Notice tone="error">{result.error}</Notice>}
    {result.success && <Notice tone="success">Preferensi tersimpan.</Notice>}
    <Button type="submit" disabled={pending}><Save size={17} />{pending ? "Menyimpan…" : "Simpan preferensi"}</Button>
  </form>;
}
