import { describe, expect, it } from "vitest";
import { decodeMimeHeader, extractMimeBodies, parseJobAlertEmail } from "@/features/sources/imap-collector";

describe("IMAP Job Alert Email Parser", () => {
  it("parses multi-job LinkedIn digest emails", () => {
    const jobs = parseJobAlertEmail({
      uid: "101",
      from: "LinkedIn Job Alerts <jobalerts-noreply@linkedin.com>",
      subject: "Fwd: 2 new jobs for devops engineer in Indonesia",
      date: "Fri, 01 Jan 2027 08:00:00 +0700",
      text: "",
      html: `
        <html><body>
          <p>Top jobs for you in Jakarta:</p>
          <a href="https://www.linkedin.com/comm/jobs/view/4123456789?utm_source=email">DevOps Engineer di Kloia</a>
          <p>Jakarta · Remote · Docker, Kubernetes, AWS, Terraform</p>
          <a href="https://www.linkedin.com/comm/jobs/view/4123456789?trk=cta">View job</a>
          <a href="https://www.linkedin.com/jobs/view/4987654321">Site Reliability Engineer at Xendit</a>
          <p>Remote · Go, Kubernetes, CI/CD</p>
        </body></html>
      `,
    });

    expect(jobs).toHaveLength(2);
    expect(jobs[0]).toMatchObject({
      source_job_id: "li-4123456789",
      title: "DevOps Engineer",
      company: "Kloia",
      source_name: "Email · LinkedIn",
      source_url: "https://www.linkedin.com/comm/jobs/view/4123456789",
      work_mode: "remote",
    });
    expect(jobs[0].skills).toEqual(expect.arrayContaining(["Docker", "Kubernetes", "AWS"]));
    expect(jobs[1]).toMatchObject({
      source_job_id: "li-4987654321",
      title: "Site Reliability Engineer",
      company: "Xendit",
    });
  });

  it("parses single-job Indonesian JobStreet / Glints alerts from subject when CTA is generic", () => {
    const jobs = parseJobAlertEmail({
      uid: "202",
      from: "Pemberitahuan Pekerjaan <alerts@jobstreet.co.id>",
      subject: "Fwd: ProHukum sedang membuka lowongan: DevSecOps Engineer",
      date: "Thu, 31 Dec 2026 10:47:00 +0700",
      text: "",
      html: `
        <html><body>
          <p>Hai Devin, ProHukum sedang membuka lowongan DevSecOps Engineer (Docker, Kubernetes, AWS, CI/CD) di Jakarta Hybrid.</p>
          <a href="https://id.jobstreet.com/id/job/88776655?utm_medium=email">Lihat lowongan</a>
        </body></html>
      `,
    });

    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({
      source_job_id: "js-88776655",
      title: "DevSecOps Engineer",
      company: "ProHukum",
      source_name: "Email · JobStreet",
      source_url: "https://id.jobstreet.com/id/job/88776655",
      work_mode: "hybrid",
    });
  });

  it("skips application confirmation and security emails", () => {
    const skipped = parseJobAlertEmail({
      uid: "303",
      from: "Lamaran Jobstreet <noreply@jobstreet.co.id>",
      subject: "Lamaranmu berhasil dikirim",
      date: "Thu, 31 Dec 2026 11:00:00 +0700",
      text: "Lamaranmu untuk posisi DevOps Engineer berhasil dikirim.",
      html: "<p>Lamaranmu berhasil dikirim</p>",
    });
    expect(skipped).toHaveLength(0);
  });

  it("decodes MIME headers and multipart quoted-printable bodies", () => {
    expect(decodeMimeHeader("=?UTF-8?B?RGV2T3BzIEVuZ2luZWVyIGRpIEtsb2lh?=")).toBe("DevOps Engineer di Kloia");

    const rawMultipart = [
      "--abc123",
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: quoted-printable",
      "",
      "DevOps=20Engineer",
      "--abc123",
      "Content-Type: text/html; charset=UTF-8",
      "Content-Transfer-Encoding: quoted-printable",
      "",
      "<a href=3D\"https://dealls.com/loker/devops-engineer-123\">DevOps Engineer</a>",
      "--abc123--",
    ].join("\r\n");

    const { html, text } = extractMimeBodies(rawMultipart, 'multipart/alternative; boundary="abc123"');
    expect(text.trim()).toBe("DevOps Engineer");
    expect(html).toContain('href="https://dealls.com/loker/devops-engineer-123"');
  });
});
