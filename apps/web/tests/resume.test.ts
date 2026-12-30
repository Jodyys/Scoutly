import { describe, expect, it } from "vitest";
import { contactSuggestions, maxResumeSize, readPdf } from "@/features/resumes/file";

describe("validasi dan ekstraksi CV", () => {
  it("menolak file PDF palsu dan upload di atas batas", async () => {
    expect(await readPdf(new File(["bukan PDF"], "contoh.pdf", { type: "application/pdf" }))).toHaveProperty("error");
    expect(await readPdf(new File([new Uint8Array(maxResumeSize + 1)], "besar.pdf"))).toHaveProperty("error", "Ukuran PDF maksimal 3 MB.");
  });

  it("memeriksa ekstensi dan MIME, lalu merapikan nama unduhan", async () => {
    expect(await readPdf(new File(["%PDF-1.4"], "contoh.txt"))).toHaveProperty("error");
    expect(await readPdf(new File(["%PDF-1.4"], "contoh.pdf", { type: "text/plain" }))).toHaveProperty("error");
    expect(await readPdf(new File(["%PDF-1.4"], "CV\nTes.PDF"))).toHaveProperty("fileName", "CV_Tes.pdf");
  });

  it("menghasilkan saran kontak hanya saat bentuknya dikenali", () => {
    expect(contactSuggestions("Telepon: +62 812-3456-7890 LinkedIn: linkedin.com/in/tes-profil")).toEqual({ phone: "+6281234567890", linkedinUrl: "https://linkedin.com/in/tes-profil" });
    expect(contactSuggestions("Kandidat dengan pengalaman administrasi")).toEqual({ phone: "", linkedinUrl: "" });
  });
});
