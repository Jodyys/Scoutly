import { describe, expect, it } from "vitest";
import { emptyProfile } from "@/features/profile/schema";
import { defaultPreferences, preferenceFormSchema } from "@/features/matching/preferences";
import { scoreJob, type MatchJob } from "@/features/matching/score";

const job = {
  title: "IT Support", description: "Menangani perangkat, jaringan kantor, dan dokumentasi untuk pengguna.\nKeterampilan: Excel, SQL",
  location: "Jakarta Selatan", work_mode: "hybrid", employment_type: "full-time", experience_requirement: "entry-level",
  salary_min: 5_000_000, salary_max: 8_000_000,
} satisfies MatchJob;
const profile = { ...emptyProfile, skills: "Excel", city: "Jakarta" };
const options = { ...defaultPreferences, keywords: ["IT Support"], required_keywords: ["jaringan"], min_salary: 9_000_000 };

describe("pencocokan lowongan", () => {
  it("menormalisasi bobot kriteria yang punya data dan memberi hasil tetap", () => {
    const result = scoreJob(job, options, profile);
    expect(result).toMatchObject({ score: 73, activeWeight: 75, configuredWeight: 100, salary: false });
    expect(result.factors[0].checks).toEqual([{ label: "Excel", met: true }, { label: "SQL", met: false }]);
    expect(scoreJob(job, options, profile)).toEqual(result);
    expect(scoreJob(job, { ...options, weight_skills: 0 }, profile).score).toBe(100);
  });

  it("menandai deskripsi pendek dan tidak memberi kredit untuk data yang hilang", () => {
    expect(scoreJob({ ...job, description: "CV segera" }, options, profile).score).toBeNull();
    expect(scoreJob(job, defaultPreferences, null)).toMatchObject({ score: null, activeWeight: 0 });
  });

  it("membedakan istilah pendek dan mengevaluasi kata yang dihindari", () => {
    const result = scoreJob({ ...job, description: `${job.description.replace("Excel, SQL", "C, C++")}\nPola kerja shift malam untuk dukungan akhir pekan.` },
      { ...defaultPreferences, excluded_keywords: ["shift malam"] }, { ...emptyProfile, skills: "C++" });
    expect(result.factors[0].checks).toEqual([{ label: "C", met: false }, { label: "C++", met: true }]);
    expect(result.factors[1].checks).toEqual([{ label: "Kata kunci dihindari · shift malam", met: false }]);
  });

  it("memvalidasi bobot yang dimasukkan dan rentang gaji", () => {
    const form = { ...defaultPreferences, keywords: "IT Support, it support", required_keywords: "", excluded_keywords: "", locations: "", min_salary: "0", max_salary: "8000000", experience_level: "", weight_skills: "0", weight_title: "25", weight_experience: "15", weight_location: "10", weight_education: "10" };
    expect(preferenceFormSchema.parse(form)).toMatchObject({ weight_skills: 0, keywords: ["IT Support"], min_salary: 0 });
    expect(preferenceFormSchema.safeParse({ ...form, weight_title: "101" }).success).toBe(false);
    expect(preferenceFormSchema.safeParse({ ...form, min_salary: "9000000" }).success).toBe(false);
  });
});
