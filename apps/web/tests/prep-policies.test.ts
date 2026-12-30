import { describe, expect, it } from "vitest";
import { extractPlatformHost, matchPlatformPolicy } from "@/features/prep/policies";
import { buildFallbackCoverLetter, buildFallbackTailoredCv, prepOutputSchema } from "@/features/prep/generator";
import type { ProfileInput } from "@/features/profile/schema";

const sampleProfile: ProfileInput = {
  fullName: "Jody Pratama",
  phone: "+628123456789",
  city: "Jakarta",
  province: "DKI Jakarta",
  linkedinUrl: "https://linkedin.com/in/jody",
  portfolioUrl: "https://jodyys.web.id",
  summary: "Full-stack engineer berpengalaman membangun aplikasi Next.js, Go, dan PostgreSQL.",
  experienceLevel: "experienced",
  skills: "TypeScript, Next.js, PostgreSQL, Docker, Go",
  languages: "Indonesia, English",
  certifications: "AWS Cloud Practitioner",
  educations: [
    { institution: "Universitas Indonesia", degree: "S1", major: "Ilmu Komputer", startYear: "2018", endYear: "2022" },
  ],
  experiences: [
    {
      company: "Tech Nusantara",
      jobTitle: "Full-Stack Engineer",
      location: "Jakarta",
      startDate: "2022-07-01",
      endDate: "",
      isCurrent: true,
      description: "Membangun layanan web TypeScript, Next.js, dan PostgreSQL dengan Docker.",
    },
  ],
};

describe("Platform Policy Engine", () => {
  it("extracts normalized hosts from URLs", () => {
    expect(extractPlatformHost("https://www.linkedin.com/jobs/view/123")).toBe("linkedin.com");
    expect(extractPlatformHost("https://boards.remotive.com/remote-jobs/dev")).toBe("boards.remotive.com");
    expect(extractPlatformHost(null)).toBe("manual");
  });

  it("matches known domains, subdomains, DB overrides, and defaults unknown to MANUAL_ONLY", () => {
    expect(matchPlatformPolicy("www.linkedin.com").policy).toBe("MANUAL_ONLY");
    expect(matchPlatformPolicy("jobs.remotive.com").policy).toBe("ASSISTED_APPLY");
    expect(matchPlatformPolicy("unknown-company-careers.io").policy).toBe("MANUAL_ONLY");

    const override = matchPlatformPolicy("custom.acme.dev", [
      { id: "1", domain: "acme.dev", policy: "AUTO_APPLY_ALLOWED", requires_user_review: false, notes: "Official API" },
    ]);
    expect(override.policy).toBe("AUTO_APPLY_ALLOWED");
    expect(override.requiresUserReview).toBe(false);
  });
});

describe("Application Prep Document Generator", () => {
  it("builds truthful fallback tailored CV prioritizing matching skills", () => {
    const cv = buildFallbackTailoredCv(sampleProfile, "jody@example.com", {
      title: "Backend Engineer (Go & PostgreSQL)",
      company: "Scoutly Labs",
      location: "Remote",
      description: "Looking for Go, PostgreSQL, and Docker experience.",
    });

    const validated = prepOutputSchema.parse(cv);
    expect(validated.content_markdown).toContain("# Jody Pratama");
    expect(validated.content_markdown).toContain("Tech Nusantara");
    expect(validated.content_markdown).toContain("Go");
    expect(validated.highlights[0]).toContain("PostgreSQL");
  });

  it("builds truthful fallback cover letter grounded in verified profile", () => {
    const letter = buildFallbackCoverLetter(sampleProfile, "jody@example.com", {
      title: "Full-Stack TypeScript Engineer",
      company: "Nusantara Digital",
      location: "Jakarta",
      description: "Build apps with TypeScript and Next.js.",
    });

    const validated = prepOutputSchema.parse(letter);
    expect(validated.content_markdown).toContain("Nusantara Digital");
    expect(validated.content_markdown).toContain("Jody Pratama");
    expect(validated.content_markdown).toContain("TypeScript");
  });
});
