"use client";

import { useTransition } from "react";
import type { Locale } from "@/lib/i18n-shared";
import { setLocale } from "@/lib/i18n-actions";

export function LocaleToggle({ locale }: { locale: Locale }) {
  const [pending, startTransition] = useTransition();
  const next: Locale = locale === "id" ? "en" : "id";

  return (
    <button
      type="button"
      className="button button-outline button-small"
      disabled={pending}
      onClick={() => startTransition(() => { void setLocale(next); })}
      aria-label={locale === "id" ? "Switch language to English" : "Ganti bahasa ke Indonesia"}
      title={locale === "id" ? "Switch to English" : "Ganti ke Bahasa Indonesia"}
    >
      {locale === "id" ? "ID · EN" : "EN · ID"}
    </button>
  );
}
