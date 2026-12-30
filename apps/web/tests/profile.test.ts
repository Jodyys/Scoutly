import { describe, expect, it } from "vitest";
import { codeSchema, credentialsSchema } from "@/features/auth/schema";
import { emptyEducation, emptyExperience, emptyProfile, profileSchema, splitList } from "@/features/profile/schema";

describe("validasi profil", () => {
  it("menerima profil dengan hanya nama dan merapikan spasi", () => {
    expect(profileSchema.parse({ ...emptyProfile, fullName: "  Dewi Putri  " }).fullName).toBe("Dewi Putri");
    expect(profileSchema.safeParse(emptyProfile).success).toBe(false);
  });

  it("tidak menerima URL dengan skema lain atau kredensial tersisip", () => {
    for (const url of ["javascript:alert(1)", "https://nama:sandi@example.com", "linkedin.com/in/dewi"]) {
      expect(profileSchema.safeParse({ ...emptyProfile, fullName: "Dewi Putri", linkedinUrl: url }).success).toBe(false);
    }
    expect(profileSchema.safeParse({ ...emptyProfile, fullName: "Dewi Putri", linkedinUrl: "https://example.com/dewi" }).success).toBe(true);
  });

  it("menandai rentang tanggal dan tahun yang terbalik atau tidak valid", () => {
    const result = profileSchema.safeParse({ ...emptyProfile, fullName: "Dewi Putri",
      educations: [{ ...emptyEducation, institution: "Universitas", startYear: "2020", endYear: "2019" }],
      experiences: [{ ...emptyExperience, company: "Perusahaan", jobTitle: "Staf", startDate: "2024-08-01", endDate: "2024-02-30" }],
    });
    expect(result.error?.issues.map((issue) => issue.path.join("."))).toEqual(["educations.0.endYear", "experiences.0.endDate"]);
  });

  it("membuang entri kosong dan deduplikasi tanpa mengubah urutan", () => {
    expect(splitList(" Excel, , SQL, EXCEL, layanan pelanggan,  sql")).toEqual(["Excel", "SQL", "layanan pelanggan"]);
  });
});

describe("validasi akun", () => {
  it("menerima kode yang dimulai dari nol", () => expect(codeSchema.parse("001234")).toBe("001234"));
  it("menolak email tidak valid dan kata sandi terlalu pendek atau melebihi batas byte", () => {
    expect(credentialsSchema.safeParse({ email: "dewi@", password: "sembilan" }).success).toBe(false);
    expect(credentialsSchema.safeParse({ email: "dewi@example.com", password: "pendek" }).success).toBe(false);
    expect(credentialsSchema.safeParse({ email: "dewi@example.com", password: "🗝️".repeat(12) }).success).toBe(false);
  });
});
