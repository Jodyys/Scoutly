export type Locale = "id" | "en";
export const localeCookie = "scoutly_lang";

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
