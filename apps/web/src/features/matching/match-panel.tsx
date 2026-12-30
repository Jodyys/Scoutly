import Link from "next/link";
import { Check, CircleMinus } from "lucide-react";
import { Notice } from "@/components/notice";
import { getCandidateProfile } from "@/features/profile/data";
import type { MatchJob } from "./score";
import { scoreJob } from "./score";
import { getJobPreferences } from "./data";
import { matchWeights } from "./preferences";

export async function MatchPanel({ job }: { job: MatchJob }) {
  const [options, profile] = await Promise.all([getJobPreferences(), getCandidateProfile()]);
  const result = options && !("error" in profile) ? scoreJob(job, options.preferences, profile.profile) : null;
  return <section className="panel form-section stack" aria-labelledby="match-heading">
    <div className="job-page-heading"><h2 id="match-heading">Kecocokan lowongan</h2><Link className="job-back" href="/preferensi">Atur preferensi</Link></div>
    {!result ? <Notice tone="error">Skor kecocokan belum dapat dimuat.</Notice> : <>
      {result.score === null ? <Notice><strong>Data belum cukup</strong><br />{result.reason}</Notice> : <div className="match-score"><strong aria-label="Skor kecocokan" data-testid="match-score">{result.score}%</strong><progress value={result.score} max={100} aria-label="Meter kecocokan" /><p>Bobot yang dihitung {result.activeWeight} dari {result.configuredWeight}. Gunakan skor sebagai panduan saat meninjau lowongan.</p></div>}
      {result.salary !== null && <p className="field-hint">{result.salary ? "Kisaran gaji sesuai dengan preferensi." : "Kisaran gaji di luar preferensi."}</p>}
      <ul className="match-factors">{result.factors.map(({ key, weight, score, checks }) => <li key={key}>
        <div className="job-page-heading"><strong>{matchWeights[key].label}</strong><span>{!weight ? "Dinonaktifkan" : score === null ? "Data belum cukup" : `${Math.round(score * 100)}% · bobot ${weight}`}</span></div>
        {weight > 0 && checks.length > 0 && <ul>{checks.map(({ label, met }) => <li key={label}>{met ? <Check size={16} aria-hidden="true" /> : <CircleMinus size={16} aria-hidden="true" />}<span>{met ? "Cocok" : "Belum cocok"} · {label}</span></li>)}</ul>}
      </li>)}</ul>
    </>}
  </section>;
}
