import { expect, type APIRequestContext } from "@playwright/test";

export async function readCode(request: APIRequestContext, email: string, subject: string) {
  const mailpit = "http://127.0.0.1:54324/api/v1";
  let code: string | undefined;
  await expect.poll(async () => {
    const list = await request.get(`${mailpit}/messages`);
    if (!list.ok()) return undefined;
    const inbox = await list.json() as { messages: { ID: string; Subject: string; To: { Address: string }[] }[] };
    const message = inbox.messages.find((entry) => entry.Subject === subject && entry.To.some(({ Address }) => Address === email));
    if (!message) return undefined;
    const response = await request.get(`${mailpit}/message/${message.ID}`);
    if (!response.ok()) return undefined;
    const body = await response.json() as { HTML: string; Text: string };
    code = body.HTML.match(/<strong>(\d{6,10})<\/strong>/)?.[1] ?? body.Text.match(/\b\d{6,10}\b/)?.[0];
    return code;
  }, { timeout: 15_000, message: `Menunggu email ${subject} di Mailpit lokal` }).toMatch(/^\d{6,10}$/);
  return code!;
}
