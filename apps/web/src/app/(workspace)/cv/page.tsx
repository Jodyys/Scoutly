import type { Metadata } from "next";
import { LottieAnimation } from "@/components/lottie-animation";
import { Notice } from "@/components/notice";
import { RetryButton } from "@/components/retry-button";
import { ResumeManager } from "@/features/resumes/resume-manager";
import type { Resume } from "@/features/resumes/data";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";

export const metadata: Metadata = { title: "CV" };

export default async function ResumePage() {
  const { user } = await requireUser();
  let resumes: Resume[] = [];
  let cleanupPending = false;
  let loadError = false;

  try {
    const [resumesRes, cleanupRes] = await Promise.all([
      query<Resume>(
        "select id, label, file_name, file_size, uploaded_at, is_default from public.resumes where user_id = $1 order by is_default desc, uploaded_at desc",
        [user.id],
      ),
      query<{ file_path: string }>("select file_path from public.resume_file_cleanup where user_id = $1 limit 1", [user.id]),
    ]);
    resumes = resumesRes.rows;
    cleanupPending = cleanupRes.rows.length > 0;
  } catch {
    loadError = true;
  }

  return <div className="stack profile-page">
    <header className="dash-header">
      <div className="dashboard-hero-row">
        <LottieAnimation preset="document" size={48} />
        <div className="dash-header-copy">
          <h1>CV</h1>
          <p>Simpan dan kelola versi CV PDF untuk lamaran Anda.</p>
        </div>
      </div>
    </header>
    {loadError ? <div className="stack"><Notice tone="error">Daftar CV belum dapat dimuat.</Notice><RetryButton /></div> : <ResumeManager resumes={resumes} cleanupPending={cleanupPending} />}
  </div>;
}
