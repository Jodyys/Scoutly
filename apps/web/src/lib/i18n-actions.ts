"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { localeCookie, type Locale } from "./i18n-shared";

export async function setLocale(locale: Locale) {
  const next: Locale = locale === "en" ? "en" : "id";
  const store = await cookies();
  store.set(localeCookie, next, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  revalidatePath("/", "layout");
}
