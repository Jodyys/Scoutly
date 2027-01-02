import type { Metadata } from "next";
import { LottieAnimation } from "@/components/lottie-animation";
import { Notice } from "@/components/notice";
import { RetryButton } from "@/components/retry-button";
import { getJobPreferences } from "@/features/matching/data";
import { PreferencesForm } from "@/features/matching/preferences-form";

export const metadata: Metadata = { title: "Preferensi" };

export default async function PreferencesPage() {
  const data = await getJobPreferences();
  return <div className="stack profile-page">
    <header className="dash-header">
      <div className="dashboard-hero-row">
        <LottieAnimation preset="compass" size={48} />
        <div className="dash-header-copy"><h1>Preferensi</h1><p>Atur target pekerjaan dan kriteria skor kecocokan.</p></div>
      </div>
    </header>
    {data ? <PreferencesForm preferences={data.preferences} initialRevision={data.revision} /> : <div className="stack"><Notice tone="error">Preferensi belum dapat dimuat.</Notice><RetryButton /></div>}
  </div>;
}
