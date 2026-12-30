import { z } from "zod";

const year = z.union([z.literal(""), z.string().regex(/^(19\d\d|20\d\d|2100)$/)], { error: "Gunakan tahun antara 1900 dan 2100." });
const date = z.union([z.literal(""), z.iso.date()], { error: "Masukkan tanggal yang valid." });
const url = z.string().trim().max(500).refine((value) => {
  if (!value) return true;
  const parsed = URL.parse(value);
  return Boolean(/^https?:\/\//i.test(value) && parsed && !parsed.username && !parsed.password);
}, "Masukkan URL lengkap dengan https:// atau http://.");

export function splitList(value: string) {
  const items = value.split(",").map((item) => item.trim()).filter(Boolean);
  return items.filter((item, index) => items.findIndex((other) => other.toLowerCase() === item.toLowerCase()) === index);
}

function commaList(maxItems: number, maxLength: number) {
  return z.string().trim().max(maxItems * (maxLength + 2)).refine((value) => {
    const entries = splitList(value);
    return entries.length <= maxItems && entries.every((entry) => entry.length <= maxLength);
  }, `Gunakan maksimal ${maxItems} entri, masing-masing hingga ${maxLength} karakter.`);
}

const educationSchema = z.object({
  institution: z.string().trim().min(1, "Masukkan nama institusi.").max(160),
  degree: z.string().trim().max(80),
  major: z.string().trim().max(120),
  startYear: year,
  endYear: year,
}).refine((value) => !value.startYear || !value.endYear || value.endYear >= value.startYear, {
  path: ["endYear"], message: "Tahun selesai harus sama dengan atau setelah tahun mulai.",
});

const experienceSchema = z.object({
  company: z.string().trim().min(1, "Masukkan nama perusahaan.").max(160),
  jobTitle: z.string().trim().min(1, "Masukkan jabatan.").max(120),
  location: z.string().trim().max(100),
  startDate: date,
  endDate: date,
  isCurrent: z.boolean(),
  description: z.string().trim().max(1000),
}).refine((value) => value.isCurrent || !value.startDate || !value.endDate || value.endDate >= value.startDate, {
  path: ["endDate"],
  message: "Tanggal selesai harus sama dengan atau setelah tanggal mulai.",
  when: ({ value }) => z.object({ startDate: date, endDate: date, isCurrent: z.boolean() }).safeParse(value).success,
});

export const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Masukkan minimal 2 karakter.").max(120),
  phone: z.string().trim().max(32).refine((value) => !value || /^[+\d().\s-]+$/.test(value) && /\d/.test(value), "Masukkan nomor telepon yang valid."),
  city: z.string().trim().max(100),
  province: z.string().trim().max(100),
  linkedinUrl: url,
  portfolioUrl: url,
  summary: z.string().trim().max(2000),
  experienceLevel: z.enum(["", "fresh-graduate", "experienced"]),
  skills: commaList(60, 80),
  languages: commaList(30, 80),
  certifications: commaList(30, 160),
  educations: z.array(educationSchema).max(20),
  experiences: z.array(experienceSchema).max(20),
});

export const versionSchema = z.iso.datetime({ offset: true });
export const savedProfileSchema = profileSchema.extend({ version: versionSchema });
export type ProfileInput = z.infer<typeof profileSchema>;
export type SavedProfile = z.infer<typeof savedProfileSchema>;

export const emptyEducation = { institution: "", degree: "", major: "", startYear: "", endYear: "" };
export const emptyExperience = { company: "", jobTitle: "", location: "", startDate: "", endDate: "", isCurrent: false, description: "" };
export const emptyProfile: ProfileInput = {
  fullName: "", phone: "", city: "", province: "", linkedinUrl: "", portfolioUrl: "", summary: "", experienceLevel: "",
  skills: "", languages: "", certifications: "", educations: [], experiences: [],
};
