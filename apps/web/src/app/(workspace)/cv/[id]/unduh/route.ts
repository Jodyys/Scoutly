import { findResume } from "@/features/resumes/data";
import { resumeId } from "@/features/resumes/file";
import { requireUser } from "@/lib/auth";
import { readPrivateFile } from "@/lib/storage";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireUser();
  const { id } = await params;
  const unavailable = () => new Response("PDF tidak tersedia.", { status: 404, headers: { "Cache-Control": "private, no-store" } });
  if (!resumeId.safeParse(id).success) return unavailable();

  const { data: resume } = await findResume(user.id, id);
  if (!resume) return unavailable();
  const pdf = await readPrivateFile(resume.file_path);
  if (!pdf) return unavailable();

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="CV.pdf"; filename*=UTF-8''${encodeURIComponent(resume.file_name).replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16)}`)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
