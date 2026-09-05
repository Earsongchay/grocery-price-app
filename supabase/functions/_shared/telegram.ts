function telegramConfig() {
  const token = Deno.env.get("TELEGRAM_BOT_TOKEN");
  const channelId = Deno.env.get("TELEGRAM_CHANNEL_ID");
  if (!token || !channelId) throw new Error("Telegram service is not configured");
  return { token, channelId };
}

async function telegramCall<T>(method: string, body: FormData | Record<string, unknown>): Promise<T> {
  const { token } = telegramConfig();
  const init: RequestInit = body instanceof FormData
    ? { method: "POST", body }
    : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, init);
  const payload = await response.json() as { ok?: boolean; result?: T; description?: string };
  if (!response.ok || !payload.ok) throw new Error(`Telegram ${method} failed: ${payload.description ?? `HTTP ${response.status}`}`);
  return payload.result as T;
}

interface TelegramFile {
  file_id: string;
  file_unique_id: string;
  file_size?: number;
  mime_type?: string;
}

export interface TelegramDocument {
  message_id: number;
  document?: TelegramFile;
  sticker?: TelegramFile;
  photo?: TelegramFile[];
}

export async function uploadTelegramPhoto(productId: string, image: Blob) {
  const { channelId } = telegramConfig();
  const form = new FormData();
  form.set("chat_id", channelId);
  form.set("caption", `product:${productId}`);
  form.set("disable_content_type_detection", "true");
  form.set("document", image, `${productId}.webp`);
  return telegramCall<TelegramDocument>("sendDocument", form);
}

export function getTelegramFile(message: TelegramDocument): TelegramFile {
  const file = message.document ?? message.sticker ?? message.photo?.at(-1);
  if (!file?.file_id || !file.file_unique_id) {
    throw new Error("Telegram upload response did not contain a supported file");
  }
  return file;
}

export async function downloadTelegramFile(fileId: string) {
  const { token } = telegramConfig();
  const file = await telegramCall<{ file_path: string }>("getFile", { file_id: fileId });
  const response = await fetch(`https://api.telegram.org/file/bot${token}/${file.file_path}`);
  if (!response.ok) throw new Error("Telegram file download failed");
  return response;
}

export async function deleteTelegramMessage(messageId: number) {
  const { channelId } = telegramConfig();
  await telegramCall<boolean>("deleteMessage", { chat_id: channelId, message_id: messageId });
}
