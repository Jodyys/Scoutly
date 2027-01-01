export type Locale = "id" | "en";
export const localeCookie = "scoutly_lang";

export const navLabels: Record<Locale, Record<string, string>> = {
  id: {
    "/dashboard": "Dashboard",
    "/lowongan": "Jobs",
    "/sumber": "Sumber",
    "/lamaran": "Lamaran",
    "/profil": "Profile",
    "/cv": "CV",
    "/preferensi": "Preferensi",
    "/logs": "Log",
    "/pengaturan": "Pengaturan",
  },
  en: {
    "/dashboard": "Dashboard",
    "/lowongan": "Jobs",
    "/sumber": "Sources",
    "/lamaran": "Applications",
    "/profil": "Profile",
    "/cv": "CV",
    "/preferensi": "Preferences",
    "/logs": "Logs",
    "/pengaturan": "Settings",
  },
};
