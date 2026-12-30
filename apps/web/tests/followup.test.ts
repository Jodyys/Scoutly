import { describe, expect, it } from "vitest";
import { followupWhatsAppLink, normalizeWhatsAppNumber } from "@/features/whatsapp/links";

describe("draf WhatsApp", () => {
  it("menormalkan nomor lokal dan internasional", () => {
    expect(normalizeWhatsAppNumber("0812 3456-7890")).toBe("6281234567890");
    expect(normalizeWhatsAppNumber("+62 (812) 3456-7890")).toBe("6281234567890");
    for (const value of ["+081234567890", "021123456", "abc+6281234567890", "+1", ""]) expect(normalizeWhatsAppNumber(value)).toBeNull();
  });

  it("mengodekan judul dan perusahaan sebagai isi draf", () => {
    const url = new URL(followupWhatsAppLink("6281234567890", "IT Support & Ops", "Contoh #1", "2026-11-27"));
    expect(url.origin + url.pathname).toBe("https://wa.me/6281234567890");
    expect(url.searchParams.get("text")).toContain("IT Support & Ops · Contoh #1");
    expect(url.searchParams.get("text")).toContain("27 Nov 2026");
  });
});
