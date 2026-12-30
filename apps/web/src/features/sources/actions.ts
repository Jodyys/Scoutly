"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { pgErrorCode, query } from "@/lib/db";
import { createSourceSchema, SOURCE_PRESETS, type JobSourceRow } from "./schema";
import { runSourceScan, type ScanSummary } from "./service";

function refreshSources() {
  revalidatePath("/sumber");
  revalidatePath("/lowongan");
  revalidatePath("/dashboard");
}

export async function createJobSource(formData: FormData): Promise<{ success?: boolean; error?: string }> {
  const { user } = await requireUser();
  const parsed = createSourceSchema.safeParse({
    name: formData.get("name"),
    kind: formData.get("kind"),
    base_url: formData.get("base_url"),
    policy: formData.get("policy") || "ASSISTED_APPLY",
    scan_interval_minutes: formData.get("scan_interval_minutes") || 60,
    enabled: formData.get("enabled") === "on",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data sumber tidak valid." };
  }

  try {
    const d = parsed.data;
    await query(
      `insert into public.job_sources (user_id, name, kind, base_url, policy, enabled, scan_interval_minutes)
       values ($1, $2, $3, $4, $5, $6, $7)`,
      [user.id, d.name, d.kind, d.base_url, d.policy, d.enabled, d.scan_interval_minutes],
    );
    refreshSources();
    return { success: true };
  } catch (error) {
    if (pgErrorCode(error) === "23505") return { error: "Sumber dengan nama tersebut sudah ada." };
    return { error: "Gagal menyimpan sumber lowongan." };
  }
}

export async function addPresetSource(presetId: string): Promise<{ success?: boolean; error?: string }> {
  const { user } = await requireUser();
  const preset = SOURCE_PRESETS.find((p) => p.id === presetId);
  if (!preset) return { error: "Preset sumber tidak ditemukan." };

  try {
    await query(
      `insert into public.job_sources (user_id, name, kind, base_url, policy, enabled, scan_interval_minutes)
       values ($1, $2, $3, $4, $5, true, $6)`,
      [user.id, preset.name, preset.kind, preset.base_url, preset.policy, preset.scan_interval_minutes],
    );
    refreshSources();
    return { success: true };
  } catch (error) {
    if (pgErrorCode(error) === "23505") return { error: `${preset.name} sudah ada di daftar sumber Anda.` };
    return { error: "Gagal menambahkan preset sumber." };
  }
}

export async function toggleJobSource(sourceId: string, enabled: boolean): Promise<{ success?: boolean; error?: string }> {
  const { user } = await requireUser();
  try {
    await query(
      `update public.job_sources set enabled = $1 where id = $2 and user_id = $3`,
      [enabled, sourceId, user.id],
    );
    refreshSources();
    return { success: true };
  } catch {
    return { error: "Gagal mengubah status sumber." };
  }
}

export async function deleteJobSource(sourceId: string): Promise<{ success?: boolean; error?: string }> {
  const { user } = await requireUser();
  try {
    await query(`delete from public.job_sources where id = $1 and user_id = $2`, [sourceId, user.id]);
    refreshSources();
    return { success: true };
  } catch {
    return { error: "Gagal menghapus sumber." };
  }
}

export async function scanJobSourceNow(sourceId: string): Promise<{ summary?: ScanSummary; error?: string }> {
  const { user } = await requireUser();
  const { rows } = await query<JobSourceRow>(
    `select * from public.job_sources where id = $1 and user_id = $2 limit 1`,
    [sourceId, user.id],
  );
  const source = rows[0];
  if (!source) return { error: "Sumber tidak ditemukan." };

  const summary = await runSourceScan(user, source);
  refreshSources();
  return { summary };
}

export async function scanAllEnabledSources(): Promise<{ summaries?: ScanSummary[]; error?: string }> {
  const { user } = await requireUser();
  const { rows } = await query<JobSourceRow>(
    `select * from public.job_sources where user_id = $1 and enabled = true and kind in ('rss', 'api') order by name asc`,
    [user.id],
  );
  if (rows.length === 0) return { error: "Belum ada sumber RSS/API aktif untuk dipindai." };

  const summaries: ScanSummary[] = [];
  for (const source of rows) {
    summaries.push(await runSourceScan(user, source));
  }
  refreshSources();
  return { summaries };
}
