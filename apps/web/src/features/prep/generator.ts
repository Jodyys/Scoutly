import { z } from "zod";
import type { SessionUser } from "@/lib/auth";
import { query } from "@/lib/db";
import type { Job } from "@/features/jobs/data";
import { getCandidateProfileForUser } from "@/features/profile/data";
import { splitList, type ProfileInput } from "@/features/profile/schema";
import { callChatCompletion, extractJsonObject, getLlmGatewayConfig, recordLlmRequest } from "@/features/llm/gateway";

export type PrepDocType = "tailored_cv" | "cover_letter";

export const PREP_PROMPT_VERSION = "v1";

export const prepOutputSchema = z.object({
  title: z.string().trim().min(3).max(200),
  content_markdown: z.string().trim().min(40).max(38000),
  highlights: z.array(z.string().trim().min(1).max(220)).max(6).default([]),
  tailoring_notes: z.string().trim().max(1500).default(""),
});

export type PrepOutput = z.infer<typeof prepOutputSchema>;

export type ApplicationDocumentRow = {
  id: string;
  user_id: string;
  job_id: string;
  doc_type: PrepDocType;
  title: string;
  content_markdown: string;
  highlights: string[];
  tailoring_notes: string;
  model_used: string;
  prompt_version: string;
  fallback_used: boolean;
  created_at: string;
  updated_at: string;
};

export function buildFallbackTailoredCv(
  profile: ProfileInput | null,
  email: string | null,
  job: Pick<Job, "title" | "company" | "location" | "description">,
): PrepOutput {
  const name = profile?.fullName?.trim() || "Kandidat Scoutly";
  const location = [profile?.city, profile?.province].filter(Boolean).join(", ");
  const contacts = [email, profile?.phone, location, profile?.linkedinUrl, profile?.portfolioUrl]
    .filter(Boolean)
    .join(" | ");
  const skills = splitList(profile?.skills ?? "");
  const jobText = `${job.title ?? ""} ${job.description ?? ""}`.toLowerCase();
  const matchedSkills = skills.filter((s) => jobText.includes(s.toLowerCase()));
  const otherSkills = skills.filter((s) => !matchedSkills.includes(s));
  const orderedSkills = [...matchedSkills, ...otherSkills];

  const lines: string[] = [
    `# ${name}`,
    contacts ? `${contacts}` : "",
    "",
    "## Ringkasan Profesional",
    profile?.summary?.trim() ||
      `Profesional yang melamar posisi ${job.title ?? "terkait"}${job.company ? ` di ${job.company}` : ""} berdasarkan profil terverifikasi Scoutly.`,
    "",
  ];

  if (orderedSkills.length > 0) {
    lines.push("## Keahlian Utama", orderedSkills.join(" · "), "");
  }

  if (profile?.experiences && profile.experiences.length > 0) {
    lines.push("## Pengalaman Kerja");
    for (const exp of profile.experiences) {
      const period = [exp.startDate, exp.isCurrent ? "Sekarang" : exp.endDate].filter(Boolean).join(" – ");
      lines.push(`### ${exp.jobTitle} — ${exp.company}${period ? ` (${period})` : ""}`);
      if (exp.location) lines.push(`*${exp.location}*`);
      if (exp.description) lines.push(exp.description);
      lines.push("");
    }
  }

  if (profile?.educations && profile.educations.length > 0) {
    lines.push("## Pendidikan");
    for (const edu of profile.educations) {
      const degreeLine = [edu.degree, edu.major].filter(Boolean).join(" ");
      const years = [edu.startYear, edu.endYear].filter(Boolean).join(" – ");
      lines.push(`- **${edu.institution}**${degreeLine ? ` — ${degreeLine}` : ""}${years ? ` (${years})` : ""}`);
    }
    lines.push("");
  }

  const certs = splitList(profile?.certifications ?? "");
  if (certs.length > 0) {
    lines.push("## Sertifikasi", ...certs.map((c) => `- ${c}`), "");
  }

  const langs = splitList(profile?.languages ?? "");
  if (langs.length > 0) {
    lines.push("## Bahasa", langs.join(" · "), "");
  }

  return {
    title: `CV Terarah — ${job.title ?? "Lowongan"}${job.company ? ` (${job.company})` : ""}`,
    content_markdown: lines.filter((l, i, arr) => !(l === "" && arr[i - 1] === "")).join("\n").trim(),
    highlights:
      matchedSkills.length > 0
        ? [`Skill cocok diprioritaskan di bagian atas: ${matchedSkills.slice(0, 6).join(", ")}`]
        : ["Struktur ATS Markdown disusun dari fakta profil terverifikasi tanpa fabrikasi."],
    tailoring_notes:
      "Dibuat menggunakan template deterministik Scoutly (fallback). Tambahkan API key LLM untuk penyusunan narasi yang lebih kontekstual.",
  };
}

export function buildFallbackCoverLetter(
  profile: ProfileInput | null,
  email: string | null,
  job: Pick<Job, "title" | "company" | "location" | "description">,
): PrepOutput {
  const name = profile?.fullName?.trim() || "Kandidat Scoutly";
  const role = job.title?.trim() || "posisi yang dibuka";
  const company = job.company?.trim() || "perusahaan Anda";
  const skills = splitList(profile?.skills ?? "");
  const jobText = `${job.title ?? ""} ${job.description ?? ""}`.toLowerCase();
  const matchedSkills = skills.filter((s) => jobText.includes(s.toLowerCase()));
  const highlighted = (matchedSkills.length > 0 ? matchedSkills : skills).slice(0, 5);
  const latestExp = profile?.experiences?.[0];

  const paragraphs = [
    `Kepada Tim Rekrutmen ${company},`,
    "",
    `Perkenalkan, saya ${name}. Saya mengajukan lamaran untuk posisi **${role}** di ${company}.`,
    latestExp
      ? `Sebelumnya saya berpengalaman sebagai **${latestExp.jobTitle}** di **${latestExp.company}**${latestExp.description ? `, di mana saya terlibat dalam ${latestExp.description.slice(0, 220)}` : ""}.`
      : profile?.summary?.trim() || "Saya memiliki latar belakang dan kesiapan teknis yang relevan dengan kebutuhan tim Anda.",
    highlighted.length > 0
      ? `Keahlian relevan yang saya kuasai antara lain: **${highlighted.join(", ")}**.`
      : "",
    `Saya sangat antusias untuk berdiskusi lebih lanjut mengenai bagaimana pengalaman saya dapat membantu tim ${company}. Terima kasih atas waktu dan pertimbangannya.`,
    "",
    "Hormat saya,",
    `**${name}**`,
    [email, profile?.phone, profile?.portfolioUrl || profile?.linkedinUrl].filter(Boolean).join(" · "),
  ].filter((line, i, arr) => !(line === "" && arr[i - 1] === ""));

  return {
    title: `Surat Lamaran — ${role}${job.company ? ` (${job.company})` : ""}`,
    content_markdown: paragraphs.join("\n").trim(),
    highlights: highlighted.length > 0 ? [`Menyoroti keahlian relevan: ${highlighted.join(", ")}`] : ["Disusun dari data profil terverifikasi."],
    tailoring_notes:
      "Draf surat lamaran deterministik (fallback). Periksa kembali detail kontak dan sesuaikan bila diperlukan sebelum mengirim.",
  };
}

function buildPrepPrompt(docType: PrepDocType, profile: ProfileInput | null, email: string | null, job: Job) {
  const isCv = docType === "tailored_cv";
  return [
    {
      role: "system" as const,
      content:
        `You are Scoutly, a truthful career application assistant. Generate a ${isCv ? "tailored ATS-friendly Markdown CV" : "concise, persuasive Indonesian cover letter in Markdown"} strictly grounded ONLY in the candidate's verified profile facts. NEVER invent employers, dates, degrees, certifications, metrics, or skills not present in the profile. Respond ONLY with valid JSON: {"title":"...","content_markdown":"...","highlights":["..."],"tailoring_notes":"..."}.`,
    },
    {
      role: "user" as const,
      content: JSON.stringify({
        doc_type: docType,
        candidate: {
          email,
          ...(profile ?? {}),
        },
        job: {
          title: job.title,
          company: job.company,
          location: job.location,
          work_mode: job.work_mode,
          employment_type: job.employment_type,
          experience_requirement: job.experience_requirement,
          description: (job.description ?? "").slice(0, 4000),
        },
      }),
    },
  ];
}

export async function listJobDocuments(userId: string, jobId: string): Promise<ApplicationDocumentRow[]> {
  const { rows } = await query<ApplicationDocumentRow>(
    `select * from public.application_documents where user_id = $1 and job_id = $2 order by doc_type asc`,
    [userId, jobId],
  );
  return rows;
}

export async function generateApplicationDocument(
  user: SessionUser,
  job: Job,
  docType: PrepDocType,
): Promise<ApplicationDocumentRow> {
  const profileRes = await getCandidateProfileForUser(user.id);
  if ("error" in profileRes) {
    throw new Error("Profil kandidat belum dapat dimuat.");
  }

  const profile = profileRes.profile;
  const cfg = getLlmGatewayConfig();
  const buildFallback = () =>
    docType === "tailored_cv"
      ? buildFallbackTailoredCv(profile, user.email, job)
      : buildFallbackCoverLetter(profile, user.email, job);

  let output: PrepOutput;
  let modelUsed = "template-fallback";
  let fallbackUsed = false;

  if (!cfg.configured) {
    output = buildFallback();
    fallbackUsed = true;
    await recordLlmRequest({
      userId: user.id,
      taskType: docType,
      model: modelUsed,
      providerUrl: "unconfigured",
      status: "fallback",
      latencyMs: 0,
      errorMessage: "Provider LLM belum dikonfigurasi; menggunakan template deterministik.",
    });
  } else {
    const started = Date.now();
    try {
      const res = await callChatCompletion(buildPrepPrompt(docType, profile, user.email, job), {
        temperature: 0.25,
        maxTokens: docType === "tailored_cv" ? 1600 : 900,
        config: cfg,
      });
      output = prepOutputSchema.parse(extractJsonObject(res.content));
      modelUsed = `${res.providerId}:${res.model}`;
      await recordLlmRequest({
        userId: user.id,
        taskType: docType,
        model: modelUsed,
        providerUrl: res.providerUrl,
        status: "ok",
        latencyMs: res.latencyMs,
        promptTokens: res.promptTokens,
        completionTokens: res.completionTokens,
      });
    } catch (error) {
      output = buildFallback();
      fallbackUsed = true;
      await recordLlmRequest({
        userId: user.id,
        taskType: docType,
        model: cfg.defaultModel,
        providerUrl: cfg.baseUrl,
        status: "error",
        latencyMs: Date.now() - started,
        errorMessage: error instanceof Error ? error.message : "Pembuatan dokumen AI gagal.",
      });
    }
  }

  const { rows } = await query<ApplicationDocumentRow>(
    `insert into public.application_documents (
      user_id, job_id, doc_type, title, content_markdown, highlights, tailoring_notes,
      model_used, prompt_version, fallback_used
    ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
    on conflict (user_id, job_id, doc_type) do update set
      title = excluded.title,
      content_markdown = excluded.content_markdown,
      highlights = excluded.highlights,
      tailoring_notes = excluded.tailoring_notes,
      model_used = excluded.model_used,
      prompt_version = excluded.prompt_version,
      fallback_used = excluded.fallback_used,
      updated_at = clock_timestamp()
    returning *`,
    [
      user.id,
      job.id,
      docType,
      output.title,
      output.content_markdown,
      output.highlights,
      output.tailoring_notes,
      modelUsed,
      PREP_PROMPT_VERSION,
      fallbackUsed,
    ],
  );

  return rows[0];
}

export async function updateApplicationDocument(
  userId: string,
  docId: string,
  contentMarkdown: string,
): Promise<ApplicationDocumentRow | null> {
  const clean = contentMarkdown.trim();
  if (clean.length < 20 || clean.length > 40000) {
    throw new Error("Isi dokumen harus antara 20 hingga 40.000 karakter.");
  }
  const { rows } = await query<ApplicationDocumentRow>(
    `update public.application_documents
     set content_markdown = $3, updated_at = clock_timestamp()
     where id = $1 and user_id = $2
     returning *`,
    [docId, userId, clean],
  );
  return rows[0] ?? null;
}
