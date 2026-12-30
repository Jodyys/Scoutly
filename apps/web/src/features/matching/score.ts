import type { Job } from "@/features/jobs/data";
import { employmentTypes, experienceLevels, workModes } from "@/features/jobs/schema";
import { splitList, type ProfileInput } from "@/features/profile/schema";
import { matchWeights, type Preferences, type WeightKey } from "./preferences";

export const strongMatchThreshold = 70;
export type MatchJob = Pick<Job, "title" | "description" | "location" | "work_mode" | "employment_type" | "experience_requirement" | "salary_min" | "salary_max">;
type Check = { label: string; met: boolean };
type Factor = { key: WeightKey; checks: Check[]; weight: number; score: number | null };

function normalize(text: string) {
  return text.normalize("NFKC").toLowerCase().trim().replace(/\s+/gu, " ");
}

function contains(text: string, phrase: string) {
  const value = normalize(phrase).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return Boolean(value) && new RegExp(`(?:^|[^\\p{L}\\p{N}+#])${value}(?=$|[^\\p{L}\\p{N}+#])`, "u").test(normalize(text));
}

function requirements(description: string, heading: RegExp) {
  const items = description.split(/\r?\n/).flatMap((line) => {
    const match = line.match(heading);
    return match ? match[1].split(/[,;·]/).map((item) => item.trim()).filter(Boolean) : [];
  });
  return items.filter((item, index) => items.findIndex((entry) => normalize(entry) === normalize(item)) === index).slice(0, 25);
}

function requiredChecks(required: string[], provided: string[]) {
  return provided.length ? required.map((label) => ({ label, met: provided.some((value) => contains(value, label)) })) : [];
}

function roleChecks(job: MatchJob, preferences: Preferences, description: string) {
  const text = [job.title, description].filter(Boolean).join(" ");
  const checks = preferences.required_keywords.map((keyword) => ({ label: `Kata kunci wajib · ${keyword}`, met: contains(text, keyword) }));
  checks.push(...preferences.excluded_keywords.map((keyword) => ({ label: `Kata kunci dihindari · ${keyword}`, met: !contains(text, keyword) })));
  if (job.title && preferences.keywords.length) {
    const roles = preferences.keywords.filter((keyword) => contains(job.title!, keyword));
    checks.unshift({ label: `Posisi · ${(roles.length ? roles : preferences.keywords).join(", ")}`, met: Boolean(roles.length) });
  }
  return checks;
}

function experienceChecks(job: MatchJob, preferences: Preferences, profile: ProfileInput | null): Check[] {
  const level = job.experience_requirement;
  const target = preferences.experience_level;
  const profileLevel = profile?.experienceLevel;
  if (!level || (!target && !profileLevel)) return [];
  if (level === "any") return [{ label: "Lowongan terbuka untuk semua tingkat pengalaman", met: true }];
  if (target) return [{ label: `Tingkat lowongan ${experienceLevels[level]} · target ${experienceLevels[target]}`, met: level === target }];
  if (profileLevel === "fresh-graduate") return [{ label: `Tingkat lowongan ${experienceLevels[level]} · profil fresh graduate`, met: level === "fresh-graduate" || level === "entry-level" }];
  return level === "fresh-graduate" ? [{ label: "Lowongan untuk fresh graduate", met: false }] : [];
}

function workplaceChecks(job: MatchJob, preferences: Preferences, profile: ProfileInput | null) {
  const checks: Check[] = [];
  const locations = preferences.locations.length ? preferences.locations : [profile?.city, profile?.province].filter((value): value is string => Boolean(value));
  if (job.location && locations.length && (job.work_mode !== "remote" || preferences.locations.length)) {
    checks.push({ label: `Lokasi · ${job.location}`, met: locations.some((place) => contains(job.location!, place)) });
  }
  if (job.work_mode && preferences.work_modes.length) checks.push({ label: `Mode kerja · ${workModes[job.work_mode]}`, met: preferences.work_modes.includes(job.work_mode) });
  if (job.employment_type && preferences.employment_types.length) checks.push({ label: `Jenis pekerjaan · ${employmentTypes[job.employment_type]}`, met: preferences.employment_types.includes(job.employment_type) });
  return checks;
}

function salaryCheck(job: MatchJob, preferences: Preferences) {
  const low = job.salary_min ?? job.salary_max;
  const high = job.salary_max ?? job.salary_min;
  if (low === null || high === null || (preferences.min_salary === null && preferences.max_salary === null)) return null;
  return (preferences.min_salary === null || high >= preferences.min_salary) && (preferences.max_salary === null || low <= preferences.max_salary);
}

export function scoreJob(job: MatchJob, preferences: Preferences, profile: ProfileInput | null) {
  const description = job.description?.trim() ?? "";
  const adequate = description.length >= 40 && (description.match(/[\p{L}\p{N}]+/gu)?.length ?? 0) >= 7;
  const criteria: Record<WeightKey, Check[]> = {
    weight_skills: requiredChecks(requirements(description, /^\s*(?:keterampilan|keahlian|skills?)(?:\s+wajib)?\s*:\s*(.+)$/iu), splitList(profile?.skills ?? "")),
    weight_title: roleChecks(job, preferences, description),
    weight_experience: experienceChecks(job, preferences, profile),
    weight_location: workplaceChecks(job, preferences, profile),
    weight_education: requiredChecks(requirements(description, /^\s*(?:pendidikan|sertifikasi|education|certification)(?:\s+wajib)?\s*:\s*(.+)$/iu), [
      ...splitList(profile?.certifications ?? ""), ...(profile?.educations.map(({ degree, major }) => [degree, major].filter(Boolean).join(" ")).filter(Boolean) ?? []),
    ]),
  };
  const factors: Factor[] = (Object.keys(matchWeights) as WeightKey[]).map((key) => {
    const checks = adequate ? criteria[key] : [];
    return { key, checks, weight: preferences[key], score: checks.length ? checks.filter(({ met }) => met).length / checks.length : null };
  });
  const active = factors.filter(({ score, weight }) => score !== null && weight > 0);
  const activeWeight = active.reduce((total, { weight }) => total + weight, 0);
  return {
    score: activeWeight ? Math.round(active.reduce((total, factor) => total + (factor.score ?? 0) * factor.weight, 0) * 100 / activeWeight) : null,
    factors,
    activeWeight,
    configuredWeight: factors.reduce((total, { weight }) => total + weight, 0),
    reason: !adequate ? "Deskripsi terlalu singkat untuk dinilai." : "Isi profil, detail lowongan, atau preferensi agar ada kriteria yang dapat dibandingkan.",
    salary: salaryCheck(job, preferences),
  };
}
