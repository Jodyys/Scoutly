import { Notice } from "@/components/notice";
import { RetryButton } from "@/components/retry-button";
import { requireUser } from "@/lib/supabase/server";
import { getCandidateProfile } from "./data";
import { ProfileForm } from "./profile-form";

export async function ProfilePage({ onboarding = false }: { onboarding?: boolean }) {
  const { user } = await requireUser();
  const result = await getCandidateProfile();

  return <div className="stack profile-page">
    <header className="page-heading"><h1>{onboarding ? "Siapkan profil Anda" : "Profil saya"}</h1><p>{onboarding ? "Isi bagian yang sudah siap. Anda bisa melengkapi sisanya nanti." : "Perbarui informasi yang ingin Anda gunakan untuk melamar pekerjaan."}</p></header>
    {"error" in result ? <div className="stack"><Notice tone="error">Data profil belum dapat dimuat.</Notice><RetryButton /></div> : <ProfileForm profile={result.profile} email={user.email ?? ""} onboarding={onboarding} />}
  </div>;
}
