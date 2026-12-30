"use server";

import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth";
import { pgErrorCode, query } from "@/lib/db";
import { versionSchema } from "@/features/profile/schema";
import { preferenceFormSchema } from "./preferences";

export async function saveJobPreferences(form: FormData) {
  const session = await getSessionUser();
  if (!session) return { error: "Sesi berakhir. Masuk kembali ke Scoutly." };
  const { user } = session;
  const values = preferenceFormSchema.safeParse({ ...Object.fromEntries(form), work_modes: form.getAll("work_modes"), employment_types: form.getAll("employment_types") });
  if (!values.success) return { error: values.error.issues[0]?.message === "Gaji maksimum harus sama dengan atau di atas minimum."
    ? values.error.issues[0].message : "Periksa isian, gunakan paling banyak 30 entri per daftar dan bobot antara 0–100." };
  const rawVersion = form.get("revision");
  const checkedVersion = versionSchema.safeParse(rawVersion);
  if (rawVersion !== "" && !checkedVersion.success) return { error: "Muat ulang halaman sebelum menyimpan." };

  const v = values.data;
  try {
    const res = checkedVersion.success
      ? await query<{ updated_at: string }>(
          `update public.job_preferences set
            keywords = $1, required_keywords = $2, excluded_keywords = $3, locations = $4,
            work_modes = $5, employment_types = $6, min_salary = $7, max_salary = $8,
            experience_level = $9, weight_skills = $10, weight_title = $11,
            weight_experience = $12, weight_location = $13, weight_education = $14
           where user_id = $15 and updated_at = $16::timestamptz
           returning updated_at`,
          [
            v.keywords, v.required_keywords, v.excluded_keywords, v.locations,
            v.work_modes, v.employment_types, v.min_salary, v.max_salary,
            v.experience_level, v.weight_skills, v.weight_title,
            v.weight_experience, v.weight_location, v.weight_education,
            user.id, checkedVersion.data,
          ],
        )
      : await query<{ updated_at: string }>(
          `insert into public.job_preferences (
            user_id, keywords, required_keywords, excluded_keywords, locations,
            work_modes, employment_types, min_salary, max_salary,
            experience_level, weight_skills, weight_title,
            weight_experience, weight_location, weight_education
          ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
          returning updated_at`,
          [
            user.id, v.keywords, v.required_keywords, v.excluded_keywords, v.locations,
            v.work_modes, v.employment_types, v.min_salary, v.max_salary,
            v.experience_level, v.weight_skills, v.weight_title,
            v.weight_experience, v.weight_location, v.weight_education,
          ],
        );
    const updatedAt = res.rows[0]?.updated_at;
    if (typeof updatedAt !== "string") return { error: "Preferensi sudah berubah di tab lain. Muat ulang halaman." };
    revalidatePath("/preferensi");
    revalidatePath("/dashboard");
    revalidatePath("/lowongan/[id]", "page");
    return { success: true, revision: updatedAt };
  } catch (error) {
    if (pgErrorCode(error) === "23505") return { error: "Preferensi sudah berubah di tab lain. Muat ulang halaman." };
    return { error: "Preferensi belum dapat disimpan." };
  }
}
