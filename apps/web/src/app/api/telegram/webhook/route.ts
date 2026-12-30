import { NextResponse } from "next/server";
import { handleTelegramUpdate, verifyTelegramWebhookSecret, type TelegramUpdate } from "@/features/telegram/bot";

export async function GET() {
  const configured = Boolean(
    process.env.TELEGRAM_BOT_TOKEN?.trim() &&
      process.env.TELEGRAM_CHAT_ID?.trim() &&
      process.env.TELEGRAM_WEBHOOK_SECRET?.trim(),
  );
  return NextResponse.json({ ok: true, configured });
}

export async function POST(request: Request) {
  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!expectedSecret || !botToken) {
    return NextResponse.json({ error: "Telegram webhook belum dikonfigurasi." }, { status: 503 });
  }

  const secretHeader = request.headers.get("x-telegram-bot-api-secret-token");
  if (!verifyTelegramWebhookSecret(secretHeader, expectedSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let payload: TelegramUpdate;
  try {
    payload = (await request.json()) as TelegramUpdate;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (typeof payload?.update_id !== "number") {
    return NextResponse.json({ error: "Missing update_id" }, { status: 400 });
  }

  const result = await handleTelegramUpdate(payload);
  return NextResponse.json({ ok: true, ...result });
}
