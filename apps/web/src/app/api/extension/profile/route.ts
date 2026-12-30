import { demoRequestOrigin } from "@/features/extension/demo-request";
import { getCandidateProfile } from "@/features/profile/data";
import { getSessionUser } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const fail = (status: number) => Response.json({ ok: false }, { status, headers });
  if (!demoRequestOrigin(request)) return fail(403);
  const session = await getSessionUser();
  if (!session) return fail(401);
  const result = await getCandidateProfile();
  if ("error" in result) return fail(503);
  const profile = result.profile;
  const education = profile?.educations.map(({ degree, major, institution }) => [degree, major, institution].filter(Boolean).join(" · ")).join("\n");
  const experience = profile?.experiences.map(({ jobTitle, company }) => [jobTitle, company].filter(Boolean).join(" · ")).join("\n");
  return Response.json({
    fullName: profile?.fullName ?? "", email: session.user.email ?? "", phone: profile?.phone ?? "",
    city: profile?.city ?? "", province: profile?.province ?? "", linkedin: profile?.linkedinUrl ?? "", portfolio: profile?.portfolioUrl ?? "",
    education: education?.slice(0, 2000) ?? "", experience: experience?.slice(0, 2000) ?? "", summary: profile?.summary ?? "",
  }, { headers });
}
