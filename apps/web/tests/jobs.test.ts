import { describe, expect, it } from "vitest";
import { emptyJob, jobSchema, jobValues, normalizeJobUrl, readJobFilters, sourceForJob } from "@/features/jobs/schema";

describe("tautan dan validasi Job Inbox", () => {
  it("menyamakan URL pelacakan tanpa membuang parameter yang mengidentifikasi lowongan", () => {
    expect(normalizeJobUrl("HTTPS://www.example.com:443/lowongan/123/?utm_Source=share&fbclid=xx&position=123&lang=id#apply"))
      .toBe("https://www.example.com/lowongan/123?lang=id&position=123");
    expect(normalizeJobUrl("https://example.com/app/#/jobs/123")).toBe("https://example.com/app#/jobs/123");
    expect(normalizeJobUrl("https://example.com/jobs?position=2")).not.toBe(normalizeJobUrl("https://example.com/jobs?position=3"));
  });

  it("menolak skema lain dan kredensial dalam URL", () => {
    for (const value of ["javascript:alert(1)", "//example.com", "https://user:password@example.com", "example.com"]) {
      expect(normalizeJobUrl(value)).toBeNull();
    }
    expect(sourceForJob("https://www.linkedin.com/jobs/view/123")).toBe("LinkedIn");
    expect(sourceForJob("https://linkedin.com.example.org/detail")).toBe("linkedin.com.example.org");
  });

  it("menerima judul atau URL saja, dan menolak input yang sama-sama kosong", () => {
    const initial = { ...emptyJob(), date_found: "2026-11-26" };
    expect(jobSchema.safeParse(initial).success).toBe(false);
    expect(jobValues(jobSchema.parse({ ...initial, title: "IT Support" }))).toMatchObject({ source_name: "Manual", title: "IT Support" });
    expect(jobValues(jobSchema.parse({ ...initial, source_url: "https://glints.com/jobs/123" }))).toMatchObject({ source_name: "Glints", title: null });
  });

  it("memvalidasi gaji, tanggal, mode kerja dan parameter pencarian", () => {
    const initial = { ...emptyJob(), title: "IT Support", date_found: "2026-11-26", work_mode: "hybrid" };
    expect(jobSchema.safeParse(initial).success).toBe(true);
    expect(jobSchema.safeParse({ ...initial, salary_min: "8000000", salary_max: "5000000" }).success).toBe(false);
    expect(jobSchema.safeParse({ ...initial, date_found: "2026-02-30" }).success).toBe(false);
    expect(readJobFilters({ q: " IT Support ", view: "saved", mode: "remote", halaman: "2", gajiMin: "0" }))
      .toMatchObject({ q: "IT Support", view: "saved", mode: "remote", halaman: 2, gajiMin: "0" });
    expect(readJobFilters({ view: ["saved", "other"], halaman: "-8", gajiMin: "abc" })).toMatchObject({ view: "", halaman: 1, gajiMin: "" });
  });
});
