import { revalidatePath } from "next/cache";
import type { SessionUser } from "@/lib/auth";
import { pgErrorCode, query } from "@/lib/db";
import { notifyNewJob } from "@/features/telegram/notifications";
import type { jobValues } from "./schema";

export async function createJob(user: SessionUser, values: ReturnType<typeof jobValues>, marked: boolean) {
  try {
    const { rows } = await query<{ id: string }>(
      `insert into public.jobs (
        user_id, title, company, location, source_name, source_url, description,
        employment_type, work_mode, salary_min, salary_max, experience_requirement,
        date_posted, date_found, notes, is_saved
      ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
      returning id`,
      [
        user.id, values.title, values.company, values.location, values.source_name, values.source_url,
        values.description, values.employment_type, values.work_mode, values.salary_min, values.salary_max,
        values.experience_requirement, values.date_posted, values.date_found, values.notes, marked,
      ],
    );
    const data = rows[0] ?? null;
    const telegram = data ? await notifyNewJob(user, values) : undefined;
    return { data, errorCode: undefined, telegram };
  } catch (error) {
    return { data: null, errorCode: pgErrorCode(error) ?? "unknown", telegram: undefined };
  }
}

export function refreshJob(id: string) {
  revalidatePath("/lowongan");
  revalidatePath(`/lowongan/${id}`);
  revalidatePath("/dashboard");
}
