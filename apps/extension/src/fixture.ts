export const demoPath = "/demo-lowongan.html";
export const localOrigins = ["http://localhost:3000", "http://127.0.0.1:3000"];
export const demoApiPath = "/api/extension/jobs";
export const profileApiPath = "/api/extension/profile";

export type JobPreview = { title: string; company: string; location: string; description: string };

export function previewTab(value: string | undefined) {
  const url = value && URL.parse(value);
  return url && localOrigins.includes(url.origin) && url.pathname === demoPath ? url : null;
}

export function validPreview(input: unknown): input is JobPreview {
  if (typeof input !== "object" || !input) return false;
  const value = input as Partial<Record<keyof JobPreview, unknown>>;
  return typeof value.title === "string" && value.title.length <= 160 && typeof value.company === "string" && value.company.length <= 160
    && typeof value.location === "string" && value.location.length <= 140 && typeof value.description === "string" && value.description.length <= 4000;
}

// Chrome serializes this function before running it in the isolated world.
export function readDemoJob(origin: string, path: string) {
  if (location.origin !== origin || location.pathname !== path) return null;
  const listing = document.querySelector("main[data-autoapply-demo]");
  if (!listing) return null;

  const read = (field: string, max: number) => {
    const element = listing.querySelector(`:scope [data-autoapply-field="${field}"]`);
    if (!(element instanceof HTMLElement) || element.closest("form, [hidden], [aria-hidden='true']") || !element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return "";
    const text = element.innerText.trim().replace(/\r\n/g, "\n");
    return text.slice(0, max);
  };

  return { title: read("title", 160), company: read("company", 160), location: read("location", 140), description: read("description", 4000) };
}

// This is used only on the AutoApply fixture, with its first-party HttpOnly session.
export async function callDemoApi(origin: string, path: string, api: string, preview: JobPreview | null) {
  if (location.origin !== origin || location.pathname !== path || (api !== "/api/extension/jobs" && (api !== "/api/extension/profile" || preview))) return { status: 403, body: null };
  const response = await fetch(api, {
    method: preview ? "POST" : "GET",
    credentials: "same-origin",
    cache: "no-store",
    redirect: "error",
    headers: { "X-AutoApply-Extension": "1", ...(preview ? { "Content-Type": "application/json" } : {}) },
    body: preview ? JSON.stringify(preview) : undefined,
    signal: AbortSignal.timeout(8000),
  });
  const body: unknown = await response.json().catch(() => null);
  return { status: response.status, body };
}
