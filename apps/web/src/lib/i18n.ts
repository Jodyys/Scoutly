import { cookies } from "next/headers";

export type Locale = "id" | "en";
export const localeCookie = "scoutly_lang";

export async function getLocale(): Promise<Locale> {
  const store = await cookies();
  return store.get(localeCookie)?.value === "en" ? "en" : "id";
}

export const navLabels: Record<Locale, Record<string, string>> = {
  id: {
    "/dashboard": "Dashboard",
    "/lowongan": "Job Pipeline",
    "/sumber": "Sumber & Otomasi",
    "/lamaran": "Lamaran",
    "/profil": "Profil & CV",
    "/cv": "CV Manager",
    "/preferensi": "Preferensi",
    "/logs": "Log & Aktivitas",
    "/pengaturan": "Pengaturan",
  },
  en: {
    "/dashboard": "Dashboard",
    "/lowongan": "Job Pipeline",
    "/sumber": "Sources & Automation",
    "/lamaran": "Applications",
    "/profil": "CV & Profile",
    "/cv": "CV Manager",
    "/preferensi": "Preferences",
    "/logs": "Logs & Activity",
    "/pengaturan": "Settings",
  },
};
