import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  whatsAppSettings: { findUnique: vi.fn() },
  whatsAppLog: { create: vi.fn() },
}));

vi.mock("@/lib/db", () => ({ default: db }));

import { sendWhatsAppMessage } from "@/lib/whatsapp";

beforeEach(() => {
  db.whatsAppSettings.findUnique.mockReset().mockResolvedValue(null);
  db.whatsAppLog.create.mockReset().mockResolvedValue({ id: "log_1" });
});

describe("WhatsApp message dispatch", () => {
  it("skips cleanly when WhatsApp is not active for the gym", async () => {
    db.whatsAppSettings.findUnique.mockResolvedValue({
      isActive: false,
      provider: "meta",
      phoneNumberId: "123",
      apiKey: "tok",
    });

    const result = await sendWhatsAppMessage({
      gymId: "gym_1",
      recipientPhone: "9876543210",
      message: "Your plan expires soon",
    });

    expect(result.ok).toBe(false);
    expect("skipped" in result && result.skipped).toBe(true);
    expect(db.whatsAppLog.create).not.toHaveBeenCalled();
  });

  it("posts to Meta Cloud API and logs SENT on success", async () => {
    db.whatsAppSettings.findUnique.mockResolvedValue({
      isActive: true,
      provider: "meta",
      phoneNumberId: "105928374",
      apiKey: "meta_secret_token",
    });

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(JSON.stringify({ messages: [{ id: "wamid.1" }] }), { status: 200 }));

    const result = await sendWhatsAppMessage({
      gymId: "gym_1",
      recipientPhone: "9876543210",
      templateName: "expiry_7d",
      message: "Renewal reminder",
    });

    expect(result).toEqual({ ok: true });
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://graph.facebook.com/v20.0/105928374/messages",
      expect.objectContaining({ method: "POST" })
    );
    expect(db.whatsAppLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        gymId: "gym_1",
        recipientPhone: "+919876543210",
        status: "SENT",
        templateName: "expiry_7d",
      }),
    });

    fetchSpy.mockRestore();
  });
});
