"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionUser } from "@/lib/supabase/server";
import { getCandidateProfile } from "@/features/profile/data";
import { saveCandidateProfile } from "@/features/profile/actions";
import { findResume } from "./data";
import { contactSuggestions, readPdf, resumeBucket, resumeId } from "./file";

type Session = NonNullable<Awaited<ReturnType<typeof getSessionUser>>>;
export type ResumeState = { error?: string; success?: string; warning?: string };
const sessionError = { error: "Sesi berakhir. Masuk kembali ke AutoApply." };
const uploadError = { error: "CV belum bisa disimpan. Coba lagi dalam beberapa saat." };
const missing = { error: "CV sudah berubah atau tidak tersedia. Muat ulang halaman." };

async function cleanOldFiles({ supabase, user }: Session) {
  const { data, error } = await supabase.from("resume_file_cleanup").select("file_path").eq("user_id", user.id).limit(100);
  if (error || !data) return false;
  const paths = data.map(({ file_path }) => file_path);
  if (!paths.length) return true;

  const { error: storageError } = await supabase.storage.from(resumeBucket).remove(paths);
  if (storageError) return false;
  const { error: queueError } = await supabase.from("resume_file_cleanup").delete().eq("user_id", user.id).in("file_path", paths);
  return !queueError;
}

export async function saveResume(id: string | null, currentLabel: string, _state: ResumeState, form: FormData): Promise<ResumeState> {
  const session = await getSessionUser();
  if (!session) return sessionError;
  if (id !== null && !resumeId.safeParse(id).success) return missing;
  const { supabase, user } = session;
  const label = z.string().trim().min(1).max(100).safeParse(form.get("label") ?? currentLabel);
  if (!label.success) return { error: "Isi label CV dengan 1–100 karakter." };

  const validated = await readPdf(form.get("pdf"));
  if ("error" in validated) return { error: validated.error };

  const current = id ? await findResume(supabase, user.id, id) : null;
  if (current && (current.error || !current.data)) return missing;
  const cvId = id ?? randomUUID();
  const path = `${user.id}/${randomUUID()}.pdf`;
  const bucket = supabase.storage.from(resumeBucket);
  const pdf = new Blob([validated.file], { type: "application/pdf" });
  const { error: storageError } = await bucket.upload(path, pdf, { contentType: "application/pdf", cacheControl: "0" });
  if (storageError) return uploadError;

  const values = { file_path: path, file_name: validated.fileName, file_size: validated.file.size, label: label.data, uploaded_at: new Date().toISOString() };
  const write = current?.data
    ? supabase.from("resumes").update(values).eq("user_id", user.id).eq("id", cvId).eq("file_path", current.data.file_path)
    : supabase.from("resumes").insert({ id: cvId, user_id: user.id, ...values });
  const result = await write.select("id").maybeSingle();

  if (result.error || !result.data) {
    // Confirm the new file is unreferenced before removal if the database response was lost.
    const check = await findResume(supabase, user.id, cvId);
    if (check.error) return uploadError;
    if (check.data?.file_path !== path) {
      const { error } = await bucket.remove([path]);
      if (error) await supabase.from("resume_file_cleanup").insert({ user_id: user.id, file_path: path });
      return current && !result.error ? missing : uploadError;
    }
  }

  const cleaned = await cleanOldFiles(session);
  revalidatePath("/cv");
  return { success: current ? "PDF CV sudah diganti." : "CV tersimpan.", warning: cleaned ? undefined : "Sebagian file lama masih menunggu penghapusan. Coba bersihkan lagi dari halaman ini." };
}

export async function changeDefaultResume(id: string): Promise<ResumeState> {
  const session = await getSessionUser();
  if (!session) return sessionError;
  if (!resumeId.safeParse(id).success) return missing;
  const { error } = await session.supabase.rpc("set_default_resume", { p_id: id });
  if (error) return { error: "CV utama belum dapat diubah." };
  revalidatePath("/cv");
  return { success: "CV utama diperbarui." };
}

export async function removeResume(id: string): Promise<ResumeState> {
  const session = await getSessionUser();
  if (!session) return sessionError;
  if (!resumeId.safeParse(id).success) return missing;
  const { data: current, error: lookupError } = await findResume(session.supabase, session.user.id, id);
  if (lookupError) return { error: "CV belum dapat dihapus. Coba lagi." };
  if (current) {
    const { data, error } = await session.supabase.from("resumes").delete().eq("user_id", session.user.id).eq("id", id).eq("file_path", current.file_path).select("id").maybeSingle();
    if (error) return { error: "CV belum dapat dihapus. Coba lagi." };
    if (!data) return missing;
  }
  const cleaned = await cleanOldFiles(session);
  revalidatePath("/cv");
  return cleaned ? { success: "CV dihapus." } : { warning: "CV sudah dihapus dari daftar. Penghapusan file masih tertunda." };
}

export async function retryResumeCleanup(): Promise<ResumeState> {
  const session = await getSessionUser();
  if (!session) return sessionError;
  const cleaned = await cleanOldFiles(session);
  revalidatePath("/cv");
  return cleaned ? { success: "File lama sudah dibersihkan." } : { error: "Penghapusan file masih tertunda. Coba lagi." };
}

export async function reviewResume(id: string) {
  const session = await getSessionUser();
  if (!session) return sessionError;
  if (!resumeId.safeParse(id).success) return missing;
  const { supabase, user } = session;
  const { data: resume } = await findResume(supabase, user.id, id);
  if (!resume) return missing;
  const { data: file } = await supabase.storage.from(resumeBucket).download(resume.file_path);
  if (!file) return { error: "PDF belum bisa dibaca dari penyimpanan." };

  try {
    const { extractPdf } = await import("./pdf");
    const { text, truncated } = await extractPdf(file);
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
