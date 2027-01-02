import { LottieAnimation } from "@/components/lottie-animation";
import { Notice } from "@/components/notice";
import { RetryButton } from "@/components/retry-button";
import { getJobPreferences } from "@/features/matching/data";
import { PreferencesForm } from "@/features/matching/preferences-form";
import { requireUser } from "@/lib/auth";
import { getCandidateProfile } from "./data";
import { ProfileForm } from "./profile-form";

export async function ProfilePage({ onboarding = false }: { onboarding?: boolean }) {
  const { user } = await requireUser();
  const [result, prefData] = await Promise.all([
    getCandidateProfile(),
    onboarding ? Promise.resolve(null) : getJobPreferences(),
  ]);

  return (
    <div className="stack profile-page">
      <header className="dash-header">
        <div className="dashboard-hero-row">
          <LottieAnimation preset="document" size={48} />
          <div className="dash-header-copy">
            <h1>{onboarding ? "Siapkan Profil" : "Profile"}</h1>
            <p>{onboarding ? "Isi bagian yang sudah siap. Sisanya bisa dilengkapi nanti." : "Kelola data kandidat dan preferensi pekerjaan Anda."}</p>
          </div>
        </div>
      </header>
      {"error" in result ? (
        <div className="stack"><Notice tone="error">Data profil belum dapat dimuat.</Notice><RetryButton /></div>
      ) : (
        <ProfileForm profile={result.profile} email={user.email ?? ""} onboarding={onboarding} />
      )}
      {!onboarding && prefData && (
        <section className="stack" id="preferensi" style={{ marginTop: "0.5rem" }}>
          <div className="dash-header-copy">
            <h2 style={{ fontSize: "1.15rem", margin: 0 }}>Preferensi Pekerjaan</h2>
            <p style={{ margin: "0.15rem 0 0" }}>Target posisi, lokasi, dan kriteria skor kecocokan AI.</p>
          </div>
          <PreferencesForm preferences={prefData.preferences} initialRevision={prefData.revision} />
        </section>
      )}
    </div>
  );
}
