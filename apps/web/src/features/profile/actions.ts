"use server";

import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth";
import { pgErrorCode, query } from "@/lib/db";
import { profileSchema, splitList, versionSchema, type ProfileInput } from "./schema";

type SaveResult = { version: string; values: ProfileInput } | { error: string; field?: string };

export async function saveCandidateProfile(input: unknown, version: unknown): Promise<SaveResult> {
  const session = await getSessionUser();
  if (!session) return { error: "Sesi berakhir. Masuk kembali untuk menyimpan profil Anda." };

  const validated = profileSchema.safeParse(input);
  if (!validated.success) {
    const issue = validated.error.issues[0];
    return { error: "Periksa data profil Anda.", field: issue.path.join(".") };
  }
  const checkedVersion = versionSchema.nullable().safeParse(version);
  if (!checkedVersion.success) return { error: "Muat ulang halaman sebelum menyimpan profil." };

  const values = validated.data;
  const skills = splitList(values.skills);
  const languages = splitList(values.languages);
  const certifications = splitList(values.certifications);
  const experiences = values.experiences.map((experience) => experience.isCurrent ? { ...experience, endDate: "" } : experience);

  try {
    const { rows } = await query<{ version: string }>(
      "select public.save_candidate_profile($1, $2::jsonb, $3::timestamptz) as version",
      [session.user.id, JSON.stringify({ ...values, skills, languages, certifications, experiences }), checkedVersion.data],
    );
    const savedVersion = rows[0]?.version;
    if (typeof savedVersion !== "string") return { error: "Profil belum dapat disimpan. Coba lagi dalam beberapa saat." };

    revalidatePath("/dashboard");
    revalidatePath("/profil");
    revalidatePath("/lowongan/[id]", "page");
    return { version: savedVersion, values: { ...values, skills: skills.join(", "), languages: languages.join(", "), certifications: certifications.join(", "), experiences } };
  } catch (error) {
    if (pgErrorCode(error) === "40001") return { error: "Profil sudah diperbarui di tempat lain. Muat ulang halaman sebelum mencoba lagi." };
    return { error: "Profil belum dapat disimpan. Coba lagi dalam beberapa saat." };
  }
}
