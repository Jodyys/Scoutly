import { describe, expect, it } from "vitest";
import {
  canonicalizeJobUrl,
  extractSkills,
  inferEmploymentType,
  inferExperience,
  inferWorkMode,
  parseJsonFeed,
  parseRssOrAtom,
  stripHtml,
} from "@/features/sources/collectors";
import { createSourceSchema, isSafeExternalUrl } from "@/features/sources/schema";
import { isJobRelevantToCandidate } from "@/features/sources/service";

describe("sources SSRF & schema validation", () => {
  it("blocks localhost, private IPs, and credentials in URLs", () => {
    expect(isSafeExternalUrl("https://remotive.com/api/remote-jobs")).toBe(true);
    expect(isSafeExternalUrl("http://localhost:3000/jobs")).toBe(false);
    expect(isSafeExternalUrl("http://127.0.0.1/api")).toBe(false);
    expect(isSafeExternalUrl("http://169.254.169.254/latest/meta-data")).toBe(false);
    expect(isSafeExternalUrl("http://192.168.1.10/rss")).toBe(false);
    expect(isSafeExternalUrl("http://10.0.0.5/rss")).toBe(false);
    expect(isSafeExternalUrl("https://user:pass@example.com/feed.xml")).toBe(false);
    expect(isSafeExternalUrl("file:///etc/passwd")).toBe(false);
  });

  it("validates createSourceSchema correctly", () => {
    const ok = createSourceSchema.safeParse({
      name: "Remotive Dev",
      kind: "api",
      base_url: "https://remotive.com/api/remote-jobs",
      policy: "ASSISTED_APPLY",
      scan_interval_minutes: 60,
      enabled: true,
    });
    expect(ok.success).toBe(true);

    const bad = createSourceSchema.safeParse({
      name: "Internal",
      kind: "rss",
      base_url: "http://127.0.0.1:8080/feed.xml",
    });
    expect(bad.success).toBe(false);
  });
});

describe("URL canonicalizer & HTML normalizer", () => {
  it("strips tracking parameters and hashes", () => {
    expect(
      canonicalizeJobUrl("https://example.com/jobs/123?utm_source=twitter&utm_medium=social&id=42#apply"),
    ).toBe("https://example.com/jobs/123?id=42");
    expect(canonicalizeJobUrl("http://127.0.0.1/secret")).toBeNull();
  });

  it("strips HTML tags and decodes entities cleanly", () => {
    const out = stripHtml("<p>Senior <b>TypeScript</b> &amp; React</p><ul><li>PostgreSQL</li></ul>");
    expect(out).toContain("Senior TypeScript & React");
    expect(out).toContain("PostgreSQL");
    expect(out).not.toContain("<p>");
  });

  it("infers work mode, employment type, experience, and skills", () => {
    const text = "Senior Full-time Remote Engineer working with TypeScript, Next.js, PostgreSQL, and Docker";
    expect(inferWorkMode(text)).toBe("remote");
    expect(inferEmploymentType(text)).toBe("full-time");
    expect(inferExperience(text)).toBe("senior");
    expect(extractSkills(text)).toEqual(expect.arrayContaining(["TypeScript", "Next.js", "PostgreSQL", "Docker"]));
  });
});

describe("RSS / Atom & JSON feed parsers", () => {
  it("parses WeWorkRemotely-style RSS XML into normalized jobs", () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0"><channel>
      <item>
        <title><![CDATA[Acme Corp: Senior Go Backend Engineer]]></title>
        <link>https://weworkremotely.com/remote-jobs/acme-go?utm_source=rss</link>
        <guid>wwr-991</guid>
        <pubDate>Tue, 29 Dec 2026 10:00:00 GMT</pubDate>
        <region>Anywhere in the World</region>
        <category>Full-Time</category>
        <description><![CDATA[<p>Build APIs with Go, PostgreSQL &amp; Docker. Remote anywhere.</p>]]></description>
      </item>
    </channel></rss>`;

    const jobs = parseRssOrAtom(xml, "We Work Remotely");
    expect(jobs).toHaveLength(1);
    expect(jobs[0].company).toBe("Acme Corp");
    expect(jobs[0].title).toBe("Senior Go Backend Engineer");
    expect(jobs[0].source_job_id).toBe("wwr-991");
    expect(jobs[0].source_url).toBe("https://weworkremotely.com/remote-jobs/acme-go");
    expect(jobs[0].work_mode).toBe("remote");
    expect(jobs[0].employment_type).toBe("full-time");
    expect(jobs[0].experience_requirement).toBe("senior");
    expect(jobs[0].skills).toEqual(expect.arrayContaining(["Go", "PostgreSQL", "Docker"]));
    expect(jobs[0].date_posted).toBe("2026-12-29");
  });

  it("parses Remotive and RemoteOK JSON payloads cleanly", () => {
    const remotive = {
      jobs: [
        {
          id: 55123,
          title: "Frontend React Developer",
          company_name: "Pixel Labs",
          candidate_required_location: "Worldwide",
          url: "https://remotive.com/remote-jobs/software-dev/frontend-55123?ref=api",
          job_type: "full_time",
          publication_date: "2026-12-28T12:00:00",
          tags: ["React", "TypeScript"],
          description: "<p>Remote full-time role building Next.js apps.</p>",
        },
      ],
    };
    const jobs = parseJsonFeed(remotive, "Remotive");
    expect(jobs).toHaveLength(1);
    expect(jobs[0].source_job_id).toBe("55123");
    expect(jobs[0].company).toBe("Pixel Labs");
    expect(jobs[0].source_url).toBe("https://remotive.com/remote-jobs/software-dev/frontend-55123");
    expect(jobs[0].skills).toEqual(expect.arrayContaining(["React", "TypeScript", "Next.js"]));

    // RemoteOK includes a legal notice object at index 0 with no position/title
    const remoteOk = [
      { legal: "API Terms of Service" },
      {
        id: "rok-77",
        position: "Platform Engineer",
        company: "CloudScale",
        location: "Remote",
        apply_url: "https://remoteok.com/remote-jobs/rok-77",
        salary_min: 120000,
        salary_max: 150000,
        tags: ["Kubernetes", "Go"],
        epoch: 1798502400,
      },
    ];
    const okJobs = parseJsonFeed(remoteOk, "RemoteOK");
    expect(okJobs).toHaveLength(1);
    expect(okJobs[0].title).toBe("Platform Engineer");
    expect(okJobs[0].salary_min).toBe(120000);
    expect(okJobs[0].salary_max).toBe(150000);
  });

  it("parses Greenhouse, Lever, JSearch, and Jooble payloads", () => {
    const greenhouse = {
      jobs: [
        {
          id: 901,
          title: "Senior DevOps Engineer",
          absolute_url: "https://boards.greenhouse.io/xendit/jobs/901",
          location: { name: "Jakarta, Indonesia" },
          content: "<p>Manage Kubernetes, AWS, and Docker clusters.</p>",
          updated_at: "2026-12-30T08:00:00Z",
        },
      ],
    };
    const ghJobs = parseJsonFeed(greenhouse, "Greenhouse · Xendit");
    expect(ghJobs).toHaveLength(1);
    expect(ghJobs[0].location).toBe("Jakarta, Indonesia");
    expect(ghJobs[0].skills).toEqual(expect.arrayContaining(["Kubernetes", "AWS", "Docker"]));

    const lever = [
      {
        id: "lev-1",
        text: "Backend Go Engineer",
        hostedUrl: "https://jobs.lever.co/example/lev-1",
        categories: { location: "Jakarta", commitment: "Full-time", team: "Platform" },
        descriptionPlain: "Build Go and PostgreSQL microservices.",
        workplaceType: "hybrid",
        createdAt: 1798502400000,
      },
    ];
    const leverJobs = parseJsonFeed(lever, "Lever");
    expect(leverJobs).toHaveLength(1);
    expect(leverJobs[0].title).toBe("Backend Go Engineer");
    expect(leverJobs[0].work_mode).toBe("hybrid");
    expect(leverJobs[0].employment_type).toBe("full-time");

    const jsearch = {
      data: [
        {
          job_id: "js-1",
          job_title: "Site Reliability Engineer",
          employer_name: "Nusantara Tech",
          job_city: "Jakarta",
          job_country: "ID",
          job_apply_link: "https://www.linkedin.com/jobs/view/12345",
          job_description: "Operate CI/CD, Docker, and Kubernetes in AWS.",
          job_employment_type: "FULLTIME",
          job_is_remote: true,
          job_min_salary: 20000000,
          job_max_salary: 35000000,
          job_salary_currency: "IDR",
          job_posted_at_datetime_utc: "2026-12-29T10:00:00.000Z",
        },
      ],
    };
    const jsJobs = parseJsonFeed(jsearch, "JSearch Indonesia");
    expect(jsJobs).toHaveLength(1);
    expect(jsJobs[0].company).toBe("Nusantara Tech");
    expect(jsJobs[0].location).toBe("Jakarta, ID");
    expect(jsJobs[0].work_mode).toBe("remote");
    expect(jsJobs[0].salary_currency).toBe("IDR");

    const jooble = {
      jobs: [
        {
          id: "jbl-5",
          title: "Cloud Infrastructure Engineer",
          company: "PT Solusi Cloud",
          location: "Bandung, Indonesia",
          link: "https://id.jooble.org/desc/jbl-5",
          snippet: "Looking for DevOps with Docker, AWS, and Python.",
          type: "Full-time",
          updated: "2026-12-30T05:00:00Z",
        },
      ],
    };
    const jblJobs = parseJsonFeed(jooble, "Jooble Indonesia");
    expect(jblJobs).toHaveLength(1);
    expect(jblJobs[0].company).toBe("PT Solusi Cloud");
    expect(jblJobs[0].location).toBe("Bandung, Indonesia");
    expect(jblJobs[0].skills).toEqual(expect.arrayContaining(["Docker", "AWS", "Python"]));
  });

  it("filters out irrelevant jobs using candidate skills and preference keywords", () => {
    const terms = { keywords: ["DevOps", "Backend"], skills: ["Docker", "Kubernetes", "Linux", "AWS"] };
    expect(
      isJobRelevantToCandidate(
        { title: "Strategic Account Manager", description: "Manage enterprise sales and merchant accounts.", skills: [] },
        terms,
      ),
    ).toBe(false);
    expect(
      isJobRelevantToCandidate(
        { title: "Site Reliability Engineer", description: "Operate Docker and Kubernetes infrastructure.", skills: ["Docker", "Kubernetes"] },
        terms,
      ),
    ).toBe(true);
    expect(
      isJobRelevantToCandidate(
        { title: "DevOps Engineer", description: "Build CI/CD pipelines.", skills: [] },
        terms,
      ),
    ).toBe(true);
  });
});
