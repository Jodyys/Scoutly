import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { normalizeJobUrl } from "@/features/jobs/schema";
import { emptyEducation, emptyExperience, emptyProfile, savedProfileSchema } from "@/features/profile/schema";

const userA = "00000000-0000-4000-8000-000000000001";
const userB = "00000000-0000-4000-8000-000000000002";
const profile = {
  ...emptyProfile,
  fullName: "Dewi Putri",
  languages: ["Indonesia"],
  certifications: [],
  skills: ["Excel", "SQL"],
  educations: [{ ...emptyEducation, institution: "Universitas", startYear: "2020", endYear: "2024" }],
  experiences: [{ ...emptyExperience, company: "Perusahaan A", jobTitle: "Staf", startDate: "2024-09-01", isCurrent: true }],
};
const migration = new URL("../../../supabase/migrations/20261126000100_candidate_profile.sql", import.meta.url);
const cvMigration = new URL("../../../supabase/migrations/20261126000200_resume_manager.sql", import.meta.url);
const jobsMigration = new URL("../../../supabase/migrations/20261126000300_job_inbox.sql", import.meta.url);
const trackerMigration = new URL("../../../supabase/migrations/20261126000400_matching_tracker.sql", import.meta.url);
const whatsappMigration = new URL("../../../supabase/migrations/20261127000100_whatsapp_preferences.sql", import.meta.url);
const telegramMigration = new URL("../../../supabase/migrations/20261127000200_telegram_preferences.sql", import.meta.url);
let db: PGlite;

async function actAs(user: string | null) {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user ?? ""]);
  await db.exec(user ? "set role authenticated" : "set role anon");
}

async function save(data: typeof profile, version: string | null) {
  await db.query("select public.save_candidate_profile($1::jsonb, $2)", [JSON.stringify(data), version]);
}

async function read() {
  const { rows } = await db.query<{ profile: unknown }>("select public.get_candidate_profile() as profile");
  return rows[0].profile === null ? null : savedProfileSchema.parse(rows[0].profile);
}

beforeAll(async () => {
  db = await PGlite.create();
  // Provide the parts of Supabase's Auth schema that PostgreSQL policies consume.
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    create schema storage;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (name text, bucket_id text);
    create function storage.foldername(name text) returns text[] language sql immutable as $$select string_to_array(name, '/')$$;
  `);
  await db.query("insert into auth.users values ($1), ($2)", [userA, userB]);
  await db.exec(await readFile(migration, "utf8"));
  await db.exec(await readFile(cvMigration, "utf8"));
  await db.exec(await readFile(jobsMigration, "utf8"));
  await db.exec(await readFile(trackerMigration, "utf8"));
  await db.exec(await readFile(whatsappMigration, "utf8"));
  await db.exec(await readFile(telegramMigration, "utf8"));
});

afterAll(async () => { await db?.close(); });

beforeEach(async () => {
  await db.exec("reset role; delete from public.telegram_preferences; delete from public.whatsapp_preferences; delete from public.applications; delete from public.resumes; delete from public.resume_file_cleanup; delete from public.job_preferences; delete from public.jobs; delete from public.profiles");
});

it("memvalidasi ambang dan mengisolasi pengaturan Telegram per akun", async () => {
  await actAs(userA);
  await expect(db.query("insert into public.telegram_preferences (user_id, minimum_score) values ($1, 101)", [userA])).rejects.toMatchObject({ code: "23514" });
  await db.query("insert into public.telegram_preferences (user_id, enabled, minimum_score) values ($1, true, 80)", [userA]);
  await actAs(userB);
  expect((await db.query("select * from public.telegram_preferences")).rows).toEqual([]);
  expect((await db.query("update public.telegram_preferences set enabled = false where user_id = $1 returning enabled", [userA])).rows).toEqual([]);
});

it("memerlukan nomor saat WhatsApp aktif dan mengisolasi pengaturannya per akun", async () => {
  await actAs(userA);
  await expect(db.query("insert into public.whatsapp_preferences (user_id, enabled) values ($1, true)", [userA])).rejects.toMatchObject({ code: "23514" });
  await db.query("insert into public.whatsapp_preferences (user_id, enabled, phone) values ($1, true, '6281234567890')", [userA]);
  await actAs(userB);
  expect((await db.query("select phone from public.whatsapp_preferences where user_id = $1", [userA])).rows).toEqual([]);
  expect((await db.query("update public.whatsapp_preferences set enabled = false where user_id = $1 returning enabled", [userA])).rows).toEqual([]);
});

describe("integritas tracker", () => {
  it("mencatat riwayat status secara atomik dan menghalangi relasi lintas akun", async () => {
    await actAs(userA);
    const { rows: [job] } = await db.query<{ id: string }>("insert into public.jobs (user_id, title, source_name) values ($1, 'IT Support', 'Manual') returning id", [userA]);
    const { rows: [resume] } = await db.query<{ id: string }>("insert into public.resumes (user_id, file_path, file_name, file_size, label) values ($1, $2, 'CV.pdf', 50, 'Utama') returning id", [userA, `${userA}/00000000-0000-4000-8000-000000000002.pdf`]);
    const { rows: [application] } = await db.query<{ id: string }>("insert into public.applications (user_id, job_id, resume_id) values ($1, $2, $3) returning id", [userA, job.id, resume.id]);
    await db.query("update public.applications set status = 'interview' where id = $1", [application.id]);
    await db.query("update public.applications set status = 'interview', notes = 'Tinjau jadwal' where id = $1", [application.id]);
    expect((await db.query("select old_status, new_status from public.application_events where application_id = $1 order by created_at", [application.id])).rows)
      .toEqual([{ old_status: null, new_status: "saved" }, { old_status: "saved", new_status: "interview" }]);
    await expect(db.query("delete from public.jobs where id = $1", [job.id])).rejects.toMatchObject({ code: "23503" });
    await actAs(userB);
    expect((await db.query("select id from public.application_events where application_id = $1", [application.id])).rows).toEqual([]);
    await expect(db.query("insert into public.applications (user_id, job_id) values ($1, $2)", [userB, job.id])).rejects.toMatchObject({ code: "23503" });
    const { rows: [otherJob] } = await db.query<{ id: string }>("insert into public.jobs (user_id, title, source_name) values ($1, 'Admin', 'Manual') returning id", [userB]);
    await expect(db.query("insert into public.applications (user_id, job_id, resume_id) values ($1, $2, $3)", [userB, otherJob.id, resume.id])).rejects.toMatchObject({ code: "23503" });
    await actAs(userA);
    await db.query("delete from public.resumes where id = $1", [resume.id]);
    expect((await db.query("select resume_id from public.applications where id = $1", [application.id])).rows).toEqual([{ resume_id: null }]);
    await db.query("delete from public.applications where id = $1", [application.id]);
    expect((await db.query("select id from public.application_events where application_id = $1", [application.id])).rows).toEqual([]);
  });
});

describe("lowongan milik akun", () => {
  it("mencegah duplikat URL dan kombinasi perusahaan, judul, lokasi", async () => {
    await actAs(userA);
    const url = normalizeJobUrl("https://example.com/jobs/1?utm_source=feed");
    await db.query("insert into public.jobs (user_id, title, company, location, source_name, source_url) values ($1, 'IT Support', 'Acme Tech', 'Jakarta', 'Manual', $2)", [userA, url]);
    await expect(db.query("insert into public.jobs (user_id, source_name, source_url) values ($1, 'Manual', $2)", [userA, normalizeJobUrl("https://example.com/jobs/1/#apply")])).rejects.toMatchObject({ code: "23505" });
    await expect(db.query("insert into public.jobs (user_id, title, company, location, source_name) values ($1, ' it  support ', 'ACME TECH', ' jakarta ', 'Manual')", [userA])).rejects.toMatchObject({ code: "23505" });
    await expect(db.query("insert into public.jobs (user_id, title, company, location, source_name) values ($1, 'IT Support', 'Acme Tech', 'Bandung', 'Manual')", [userA])).resolves.toBeDefined();
  });

  it("menyaring lowongan bertanda dan rentang gaji sambil mengisolasi akun", async () => {
    await actAs(userA);
    const { rows: [created] } = await db.query<{ id: string }>("insert into public.jobs (user_id, title, location, source_name, work_mode, salary_min, salary_max, is_saved) values ($1, 'Dukungan IT', 'Jakarta Barat', 'Manual', 'hybrid', 5000000, 7000000, true) returning id", [userA]);
    await db.query("insert into public.jobs (user_id, title, location, source_name, work_mode) values ($1, 'Dukungan IT kedua', 'Jakarta', 'Manual', 'hybrid')", [userA]);
    const search = "select id from public.search_job_inbox('IT', 'jakarta', 'hybrid', null, null, 6500000, 7500000, true)";
    expect((await db.query(search)).rows).toEqual([created]);
    await actAs(userB);
    expect((await db.query(search)).rows).toEqual([]);
    expect((await db.query("update public.jobs set title = 'Nama lain' where id = $1 returning id", [created.id])).rows).toEqual([]);
    expect((await db.query("delete from public.jobs where id = $1 returning id", [created.id])).rows).toEqual([]);
    await actAs(null);
    await expect(db.query(search)).rejects.toMatchObject({ code: "42501" });
  });
});

describe("migration dan kebijakan kepemilikan", () => {
  it("menolak akses tabel dan RPC dari sesi anonim", async () => {
    await actAs(null);
    await expect(read()).rejects.toMatchObject({ code: "42501" });
    await expect(save(profile, null)).rejects.toMatchObject({ code: "42501" });
    await expect(db.query("select id from public.profiles")).rejects.toMatchObject({ code: "42501" });
  });

  it("menyimpan, membaca, dan mengganti entri profil milik pemilik dalam satu transaksi", async () => {
    await actAs(userA);
    expect(await read()).toBeNull();
    await save(profile, null);
    const saved = (await read())!;
    expect(saved).toMatchObject({ fullName: "Dewi Putri", skills: "Excel, SQL", languages: "Indonesia", educations: profile.educations, experiences: profile.experiences });
    await save({ ...profile, skills: ["SQL"], educations: [] }, saved.version);
    const updated = await read();
    expect(updated).toMatchObject({ skills: "SQL", educations: [] });
    expect(updated?.version).not.toBe(saved.version);
    await expect(save(profile, saved.version)).rejects.toMatchObject({ code: "40001" });
    await expect(save(profile, null)).rejects.toMatchObject({ code: "40001" });
  });

  it("menolak duplikat database dan memutar balik seluruh perubahan profil", async () => {
    await actAs(userA);
    await save(profile, null);
    const saved = (await read())!;
    await expect(save({ ...profile, fullName: "Nama Baru", skills: ["Excel", " excel "] }, saved.version)).rejects.toMatchObject({ code: "23505" });
    expect(await read()).toEqual(saved);
  });

  it("mengisolasi profil dan entri turunan saat akun lain mengetahui ID pemilik", async () => {
    await actAs(userA);
    await save(profile, null);
    await actAs(userB);
    expect(await read()).toBeNull();
    await save({ ...profile, fullName: "Akun Kedua", experiences: [], educations: [], skills: [] }, null);
    expect((await read())?.fullName).toBe("Akun Kedua");
    for (const table of ["profiles", "educations", "experiences", "skills"]) {
      const key = table === "profiles" ? "id" : "user_id";
      expect((await db.query(`select id from public.${table} where ${key} = $1`, [userA])).rows).toEqual([]);
      expect((await db.query(`delete from public.${table} where ${key} = $1 returning id`, [userA])).rows).toEqual([]);
    }
    await expect(db.query("insert into public.skills (user_id, name) values ($1, 'Akses silang')", [userA])).rejects.toMatchObject({ code: "42501" });
    await expect(db.query("update public.profiles set full_name = 'Nama lain' where id = $1 returning id", [userA])).resolves.toMatchObject({ rows: [] });
    await actAs(userA);
    expect(await read()).toMatchObject({ fullName: "Dewi Putri", educations: profile.educations, experiences: profile.experiences });
  });
});
