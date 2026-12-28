import "server-only";
import prisma from "@/lib/db";
import { decryptSecret } from "@/lib/secret-box";

export type WhatsAppSendResult =
  | { ok: true; skipped?: false }
  | { ok: false; skipped?: boolean; error?: string };

function normalizePhone(phone: string): string {
  const trimmed = phone.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

/**
 * Dispatches a WhatsApp message using the gym's configured Meta Cloud API or
 * Twilio credentials and records the attempt in whatsapp_logs.
 */
export async function sendWhatsAppMessage(params: {
  gymId: string;
  recipientPhone: string;
  message: string;
  templateName?: string;
}): Promise<WhatsAppSendResult> {
  const cleanDigits = normalizePhone(params.recipientPhone);
  if (cleanDigits.length < 10) {
    return { ok: false, skipped: true, error: "Invalid phone number" };
  }

  const settings = await prisma.whatsAppSettings.findUnique({
    where: { gymId: params.gymId },
  });

  if (!settings || !settings.isActive || !settings.apiKey || !settings.phoneNumberId) {
    return { ok: false, skipped: true, error: "WhatsApp is not configured or active" };
  }

  const provider = (settings.provider || "meta").toLowerCase();
  let status: "SENT" | "FAILED" = "FAILED";
  let responseSummary = "";

  try {
    const apiKey = decryptSecret(settings.apiKey);
    if (provider === "twilio") {
      const accountSid = settings.businessId?.trim();
      if (!accountSid) {
        responseSummary = "Missing Twilio Account SID";
      } else {
        const body = new URLSearchParams({
          From: settings.phoneNumberId.startsWith("whatsapp:")
            ? settings.phoneNumberId
            : `whatsapp:+${normalizePhone(settings.phoneNumberId)}`,
          To: `whatsapp:+${cleanDigits}`,
          Body: params.message,
        });
        const res = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`,
          {
            method: "POST",
            headers: {
              authorization: `Basic ${Buffer.from(`${accountSid}:${apiKey}`).toString("base64")}`,
              "content-type": "application/x-www-form-urlencoded",
            },
            signal: AbortSignal.timeout(10_000),
            body: body.toString(),
          }
        );
        const text = await res.text().catch(() => "");
        responseSummary = text.slice(0, 300);
        if (res.ok) status = "SENT";
      }
    } else {
      const res = await fetch(
        `https://graph.facebook.com/v20.0/${encodeURIComponent(settings.phoneNumberId)}/messages`,
        {
          method: "POST",
          headers: {
            authorization: `Bearer ${apiKey}`,
            "content-type": "application/json",
          },
          signal: AbortSignal.timeout(10_000),
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: cleanDigits,
            type: "text",
            text: { body: params.message },
          }),
        }
      );
      const text = await res.text().catch(() => "");
      responseSummary = text.slice(0, 300);
      if (res.ok) status = "SENT";
    }
  } catch (err) {
    responseSummary = err instanceof Error ? err.message.slice(0, 300) : "Network error";
  }

  await prisma.whatsAppLog
    .create({
      data: {
        gymId: params.gymId,
        recipientPhone: `+${cleanDigits}`,
        templateName: params.templateName || null,
        message: params.message,
        status,
        response: responseSummary || null,
      },
    })
    .catch((err) => console.error("[WhatsAppLog Error]:", err));

  return status === "SENT"
    ? { ok: true }
    : { ok: false, error: responseSummary || "WhatsApp provider error" };
}
