"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { deletePrivateFiles, readPrivateFile, savePrivateFile } from "@/lib/storage";
import { getCandidateProfile } from "@/features/profile/data";
import { saveCandidateProfile } from "@/features/profile/actions";
import { findResume } from "./data";
import { contactSuggestions, readPdf, resumeId } from "./file";

export type ResumeState = { error?: string; success?: string; warning?: string };
const sessionError = { error: "Sesi berakhir. Masuk kembali ke Scoutly." };
const uploadError = { error: "CV belum bisa disimpan. Coba lagi dalam beberapa saat." };
const missing = { error: "CV sudah berubah atau tidak tersedia. Muat ulang halaman." };

async function cleanOldFiles(userId: string) {
  try {
    const { rows } = await query<{ file_path: string }>(
      "select file_path from public.resume_file_cleanup where user_id = $1 limit 100",
      [userId],
    );
    const paths = rows.map(({ file_path }) => file_path);
    if (!paths.length) return true;
    const deleted = await deletePrivateFiles(paths);
    if (!deleted) return false;
    await query("delete from public.resume_file_cleanup where user_id = $1 and file_path = any($2::text[])", [userId, paths]);
    return true;
  } catch {
    return false;
  }
}

export async function saveResume(id: string | null, currentLabel: string, _state: ResumeState, form: FormData): Promise<ResumeState> {
  const session = await getSessionUser();
  if (!session) return sessionError;
  if (id !== null && !resumeId.safeParse(id).success) return missing;
  const { user } = session;
  const label = z.string().trim().min(1).max(100).safeParse(form.get("label") ?? currentLabel);
  if (!label.success) return { error: "Isi label CV dengan 1–100 karakter." };

  const validated = await readPdf(form.get("pdf"));
  if ("error" in validated) return { error: validated.error };

  const current = id ? await findResume(user.id, id) : null;
  if (current && (current.error || !current.data)) return missing;
  const cvId = id ?? randomUUID();
  const relPath = `${user.id}/${randomUUID()}.pdf`;
  const bytes = new Uint8Array(await validated.file.arrayBuffer());

  try {
    await savePrivateFile(relPath, bytes);
  } catch {
    return uploadError;
  }

  let savedId: string | null = null;
  let dbError = false;
  try {
    const uploadedAt = new Date().toISOString();
    const res = current?.data
      ? await query<{ id: string }>(
          `update public.resumes
           set file_path = $1, file_name = $2, file_size = $3, label = $4, uploaded_at = $5
           where user_id = $6 and id = $7 and file_path = $8
           returning id`,
          [relPath, validated.fileName, validated.file.size, label.data, uploadedAt, user.id, cvId, current.data.file_path],
        )
      : await query<{ id: string }>(
          `insert into public.resumes (id, user_id, file_path, file_name, file_size, label, uploaded_at)
           values ($1, $2, $3, $4, $5, $6, $7)
           returning id`,
          [cvId, user.id, relPath, validated.fileName, validated.file.size, label.data, uploadedAt],
        );
    savedId = res.rows[0]?.id ?? null;
  } catch {
    dbError = true;
  }

  if (dbError || !savedId) {
    const check = await findResume(user.id, cvId);
    if (check.error) return uploadError;
    if (check.data?.file_path !== relPath) {
      const removed = await deletePrivateFiles([relPath]);
      if (!removed) {
        await query("insert into public.resume_file_cleanup (user_id, file_path) values ($1, $2) on conflict do nothing", [user.id, relPath]).catch(() => {});
      }
      return current && !dbError ? missing : uploadError;
    }
  }

  const cleaned = await cleanOldFiles(user.id);
  revalidatePath("/cv");
  return { success: current ? "PDF CV sudah diganti." : "CV tersimpan.", warning: cleaned ? undefined : "Sebagian file lama masih menunggu penghapusan. Coba bersihkan lagi dari halaman ini." };
}

export async function changeDefaultResume(id: string): Promise<ResumeState> {
  const session = await getSessionUser();
  if (!session) return sessionError;
  if (!resumeId.safeParse(id).success) return missing;
  try {
    await query("select public.set_default_resume($1, $2)", [session.user.id, id]);
    revalidatePath("/cv");
    return { success: "CV utama diperbarui." };
  } catch {
    return { error: "CV utama belum dapat diubah." };
  }
}

export async function removeResume(id: string): Promise<ResumeState> {
  const session = await getSessionUser();
  if (!session) return sessionError;
  if (!resumeId.safeParse(id).success) return missing;
  const { data: current, error: lookupError } = await findResume(session.user.id, id);
  if (lookupError) return { error: "CV belum dapat dihapus. Coba lagi." };
  if (current) {
    try {
      const { rows } = await query<{ id: string }>(
        "delete from public.resumes where user_id = $1 and id = $2 and file_path = $3 returning id",
        [session.user.id, id, current.file_path],
      );
      if (!rows[0]) return missing;
    } catch {
      return { error: "CV belum dapat dihapus. Coba lagi." };
    }
  }
  const cleaned = await cleanOldFiles(session.user.id);
  revalidatePath("/cv");
  return cleaned ? { success: "CV dihapus." } : { warning: "CV sudah dihapus dari daftar. Penghapusan file masih tertunda." };
}

export async function retryResumeCleanup(): Promise<ResumeState> {
  const session = await getSessionUser();
  if (!session) return sessionError;
  const cleaned = await cleanOldFiles(session.user.id);
  revalidatePath("/cv");
  return cleaned ? { success: "File lama sudah dibersihkan." } : { error: "Penghapusan file masih tertunda. Coba lagi." };
}

export async function reviewResume(id: string) {
  const session = await getSessionUser();
  if (!session) return sessionError;
  if (!resumeId.safeParse(id).success) return missing;
  const { data: resume } = await findResume(session.user.id, id);
  if (!resume) return missing;
  const buffer = await readPrivateFile(resume.file_path);
  if (!buffer) return { error: "PDF belum bisa dibaca dari penyimpanan." };

  try {
    const { extractPdf } = await import("./pdf");
    const { text, truncated } = await extractPdf(new Blob([new Uint8Array(buffer)], { type: "application/pdf" }));
    const profile = await getCandidateProfile();
    const suggestions = contactSuggestions(text);
    return {
      text, truncated, canApply: Boolean(profile.profile),
      phone: profile.profile?.phone ? "" : suggestions.phone,
      linkedinUrl: profile.profile?.linkedinUrl ? "" : suggestions.linkedinUrl,
    };
  } catch {
    return { error: "Teks PDF belum bisa diekstrak. File PDF masih tersimpan dan bisa diunduh." };
  }
}

export async function applyResumeSuggestions(input: unknown): Promise<ResumeState> {
  if (!await getSessionUser()) return sessionError;
  const selected = z.object({ phone: z.string().trim().max(32), linkedinUrl: z.string().trim().max(500) }).safeParse(input);
  if (!selected.success) return { error: "Periksa batas panjang saran yang dipilih." };
  const { profile } = await getCandidateProfile();
  if (!profile) return { error: "Simpan profil dasar terlebih dahulu." };

  const phone = profile.phone || selected.data.phone;
  const linkedinUrl = profile.linkedinUrl || selected.data.linkedinUrl;
  if (phone === profile.phone && linkedinUrl === profile.linkedinUrl) return { error: "Pilih saran untuk mengisi kolom profil yang masih kosong." };
  const result = await saveCandidateProfile({ ...profile, phone, linkedinUrl }, profile.version);
  if ("error" in result) return { error: result.error + (result.field ? " Periksa nomor telepon atau URL LinkedIn." : "") };
  return { success: "Saran yang Anda pilih sudah disimpan ke profil." };
}
