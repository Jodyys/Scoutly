import { z } from "zod";
import { employmentType, salaryInput, workMode } from "@/features/jobs/schema";
import { splitList } from "@/features/profile/schema";

export const matchWeights = {
  weight_skills: { label: "Keterampilan", initial: 40 },
  weight_title: { label: "Jabatan dan kata kunci", initial: 25 },
  weight_experience: { label: "Pengalaman", initial: 15 },
  weight_location: { label: "Lokasi dan tipe kerja", initial: 10 },
  weight_education: { label: "Pendidikan dan sertifikasi", initial: 10 },
} as const;

const list = z.array(z.string().trim().min(1).max(100)).max(30);
const weight = z.number().int().min(0).max(100);
const salaryAmount = z.number().int().min(0).max(999999999999).nullable();
const targetLevel = z.enum(["fresh-graduate", "entry-level", "mid-level", "senior"]);
const rows = z.object({
  keywords: list, required_keywords: list, excluded_keywords: list, locations: list,
  work_modes: z.array(workMode).max(3), employment_types: z.array(employmentType).max(4),
  min_salary: salaryAmount, max_salary: salaryAmount, experience_level: targetLevel.nullable(),
  weight_skills: weight, weight_title: weight, weight_experience: weight, weight_location: weight, weight_education: weight,
});

export const preferencesSchema = rows.refine((value) => value.min_salary === null || value.max_salary === null || value.min_salary <= value.max_salary,
  { path: ["max_salary"], message: "Gaji maksimum harus sama dengan atau di atas minimum." });
export type Preferences = z.infer<typeof preferencesSchema>;
export type WeightKey = keyof typeof matchWeights;

export const defaultPreferences: Preferences = {
  keywords: [], required_keywords: [], excluded_keywords: [], locations: [], work_modes: [], employment_types: [],
  min_salary: null, max_salary: null, experience_level: null,
  weight_skills: matchWeights.weight_skills.initial, weight_title: matchWeights.weight_title.initial,
  weight_experience: matchWeights.weight_experience.initial, weight_location: matchWeights.weight_location.initial,
  weight_education: matchWeights.weight_education.initial,
};

const commaList = z.string().max(3060).transform(splitList);
const parseSalary = salaryInput.transform((value) => value ? Number(value) : null);
const parseWeight = z.string().regex(/^\d{1,3}$/).transform(Number);
export const preferenceFormSchema = rows.extend({
  keywords: commaList, required_keywords: commaList, excluded_keywords: commaList, locations: commaList,
  min_salary: parseSalary, max_salary: parseSalary, experience_level: targetLevel.or(z.literal("")).transform((value) => value || null),
  weight_skills: parseWeight, weight_title: parseWeight, weight_experience: parseWeight, weight_location: parseWeight, weight_education: parseWeight,
}).pipe(preferencesSchema);
