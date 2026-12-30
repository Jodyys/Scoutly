"use server";

import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/supabase/server";
import { versionSchema } from "@/features/profile/schema";
import { preferenceFormSchema } from "./preferences";

export async function saveJobPreferences(form: FormData) {
  const session = await getSessionUser();
  if (!session) return { error: "Sesi berakhir. Masuk kembali ke AutoApply." };
  const { supabase, user } = session;
  const values = preferenceFormSchema.safeParse({ ...Object.fromEntries(form), work_modes: form.getAll("work_modes"), employment_types: form.getAll("employment_types") });
  if (!values.success) return { error: values.error.issues[0]?.message === "Gaji maksimum harus sama dengan atau di atas minimum."
    ? values.error.issues[0].message : "Periksa isian, gunakan paling banyak 30 entri per daftar dan bobot antara 0–100." };
  const rawVersion = form.get("revision");
  const checkedVersion = versionSchema.safeParse(rawVersion);
  if (rawVersion !== "" && !checkedVersion.success) return { error: "Muat ulang halaman sebelum menyimpan." };

  const query = checkedVersion.success
    ? supabase.from("job_preferences").update(values.data).eq("user_id", user.id).eq("updated_at", checkedVersion.data)
    : supabase.from("job_preferences").insert({ ...values.data, user_id: user.id });
  const { data, error } = await query.select("updated_at").maybeSingle();
  if (error?.code === "23505" || (!error && !data)) return { error: "Preferensi sudah berubah di tab lain. Muat ulang halaman." };
  if (error || typeof data?.updated_at !== "string") return { error: "Preferensi belum dapat disimpan." };
  revalidatePath("/preferensi");
  revalidatePath("/dashboard");
  revalidatePath("/lowongan/[id]", "page");
  return { success: true, revision: data.updated_at };
}
