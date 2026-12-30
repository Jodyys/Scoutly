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
const initialMigration = new URL("../../../db/migrations/001_initial_scoutly.sql", import.meta.url);
let db: PGlite;

async function saveProfile(userId: string, data: typeof profile, version: string | null) {
  await db.query("select public.save_candidate_profile($1, $2::jsonb, $3::timestamptz)", [userId, JSON.stringify(data), version]);
}

async function readProfile(userId: string) {
  const { rows } = await db.query<{ profile: unknown }>("select public.get_candidate_profile($1) as profile", [userId]);
  return rows[0].profile === null ? null : savedProfileSchema.parse(rows[0].profile);
}

beforeAll(async () => {
  db = await PGlite.create();
  await db.exec(await readFile(initialMigration, "utf8"));
  await db.query("insert into public.users (id, email, password_hash) values ($1, 'a@example.com', 'hash'), ($2, 'b@example.com', 'hash')", [userA, userB]);
});

beforeEach(async () => {
  await db.exec("truncate public.applications, public.jobs, public.resumes, public.resume_file_cleanup, public.profiles, public.job_preferences, public.job_sources cascade");
});

afterAll(async () => {
  await db?.close();
});

describe("Scoutly pure PostgreSQL schema", () => {
  it("isolates profiles per user and enforces optimistic version lock", async () => {
    await saveProfile(userA, profile, null);
    const saved = await readProfile(userA);
    expect(saved?.fullName).toBe("Dewi Putri");
    expect(await readProfile(userB)).toBeNull();

    await expect(saveProfile(userA, { ...profile, fullName: "Stale" }, "2020-01-01T00:00:00.000Z")).rejects.toThrow();
  });

  it("enforces job deduplication by canonical URL and (company, title, location)", async () => {
    const url = normalizeJobUrl("https://example.com/jobs/1?utm_source=test");
    await db.query(
      "insert into public.jobs (user_id, title, company, location, source_name, source_url) values ($1, 'DevOps', 'Acme', 'Jakarta', 'example.com', $2)",
      [userA, url],
    );
    await expect(
      db.query(
        "insert into public.jobs (user_id, title, company, location, source_name, source_url) values ($1, 'Other', 'Other', 'Bandung', 'example.com', $2)",
        [userA, url],
      ),
    ).rejects.toThrow();
    await expect(
      db.query(
        "insert into public.jobs (user_id, title, company, location, source_name) values ($1, ' devops ', 'ACME', 'jakarta', 'manual')",
        [userA],
      ),
    ).rejects.toThrow();
  });

  it("records application_events automatically and builds application_dashboard", async () => {
    const { rows: [job] } = await db.query<{ id: string }>(
      "insert into public.jobs (user_id, title, company, source_name) values ($1, 'Backend', 'Scoutly', 'manual') returning id",
      [userA],
    );
    const { rows: [app] } = await db.query<{ id: string }>(
      "insert into public.applications (user_id, job_id, status) values ($1, $2, 'ready') returning id",
      [userA, job.id],
    );
    await db.query("update public.applications set status = 'applied' where id = $1", [app.id]);

    const { rows: events } = await db.query<{ old_status: string | null; new_status: string }>(
      "select old_status, new_status from public.application_events where application_id = $1 order by created_at asc",
      [app.id],
    );
    expect(events).toEqual([
      { old_status: null, new_status: "ready" },
      { old_status: "ready", new_status: "applied" },
    ]);

    const { rows: [dash] } = await db.query<{ dashboard: { applied: number } }>(
      "select public.application_dashboard($1, current_date + 7) as dashboard",
      [userA],
    );
    expect(dash.dashboard.applied).toBe(1);
  });
});
