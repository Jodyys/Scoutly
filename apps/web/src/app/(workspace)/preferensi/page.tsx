import type { Metadata } from "next";
import { Notice } from "@/components/notice";
import { RetryButton } from "@/components/retry-button";
import { getJobPreferences } from "@/features/matching/data";
import { PreferencesForm } from "@/features/matching/preferences-form";

export const metadata: Metadata = { title: "Preferensi kerja" };

export default async function PreferencesPage() {
  const data = await getJobPreferences();
  return <div className="stack profile-page"><header className="page-heading"><h1>Preferensi kerja</h1><p>Atur target pekerjaan dan kriteria skor kecocokan.</p></header>
    {data ? <PreferencesForm preferences={data.preferences} initialRevision={data.revision} /> : <div className="stack"><Notice tone="error">Preferensi belum dapat dimuat.</Notice><RetryButton /></div>}
  </div>;
}
