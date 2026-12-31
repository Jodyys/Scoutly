import { cookies } from "next/headers";
import { localeCookie, type Locale } from "./i18n-shared";

export type { Locale };
export { localeCookie, navLabels } from "./i18n-shared";

export async function getLocale(): Promise<Locale> {
  const store = await cookies();
  return store.get(localeCookie)?.value === "en" ? "en" : "id";
}
