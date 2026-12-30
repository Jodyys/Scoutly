import type { Metadata } from "next";
import { Notice } from "@/components/notice";
import { RetryButton } from "@/components/retry-button";
import { ResumeManager } from "@/features/resumes/resume-manager";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "CV Manager" };

export default async function ResumePage() {
  const { supabase, user } = await requireUser();
  const [resumes, cleanup] = await Promise.all([
    supabase.from("resumes").select("id, label, file_name, file_size, uploaded_at, is_default").eq("user_id", user.id).order("is_default", { ascending: false }).order("uploaded_at", { ascending: false }),
    supabase.from("resume_file_cleanup").select("file_path").eq("user_id", user.id).limit(1),
  ]);

  return <div className="stack profile-page"><header className="page-heading"><h1>CV Manager</h1><p>Simpan dan kelola versi CV PDF untuk lamaran Anda.</p></header>
    {resumes.error || cleanup.error ? <div className="stack"><Notice tone="error">Daftar CV belum dapat dimuat.</Notice><RetryButton /></div> : <ResumeManager resumes={resumes.data} cleanupPending={Boolean(cleanup.data.length)} />}
  </div>;
}
