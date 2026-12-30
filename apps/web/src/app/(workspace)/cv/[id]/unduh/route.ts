import { findResume } from "@/features/resumes/data";
import { resumeBucket, resumeId } from "@/features/resumes/file";
import { requireUser } from "@/lib/supabase/server";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { supabase, user } = await requireUser();
  const { id } = await params;
  const unavailable = () => new Response("PDF tidak tersedia.", { status: 404, headers: { "Cache-Control": "private, no-store" } });
  if (!resumeId.safeParse(id).success) return unavailable();

  const { data: resume } = await findResume(supabase, user.id, id);
  if (!resume) return unavailable();
  const { data: pdf } = await supabase.storage.from(resumeBucket).download(resume.file_path);
  if (!pdf) return unavailable();

  return new Response(pdf, { headers: {
    "Content-Type": "application/pdf",
    "Content-Disposition": `attachment; filename="CV.pdf"; filename*=UTF-8''${encodeURIComponent(resume.file_name).replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16)}`)}`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  } });
}
