import { query } from "@/lib/db";

export type ResumeFileRef = { id: string; file_path: string; file_name: string };
export type Resume = { id: string; label: string; file_name: string; file_size: number; is_default: boolean; uploaded_at: string };

export async function findResume(userId: string, id: string): Promise<{ data: ResumeFileRef | null; error: unknown }> {
  try {
    const { rows } = await query<ResumeFileRef>(
      "select id, file_path, file_name from public.resumes where id = $1 and user_id = $2 limit 1",
      [id, userId],
    );
    return { data: rows[0] ?? null, error: null };
  } catch (error) {
    return { data: null, error };
  }
}
