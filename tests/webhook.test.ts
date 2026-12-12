import crypto from "crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const payment = vi.hoisted(() => ({ findFirst: vi.fn() }));

vi.mock("@/lib/db", () => ({
  default: {
    payment,
    $transaction: vi.fn(),
  },
}));

vi.mock("@/lib/audit", () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/invoice-email", () => ({
  sendMemberInvoiceEmail: vi.fn().mockResolvedValue(undefined),
}));

import { POST } from "@/app/api/webhooks/payment/route";

const SECRET = "test-webhook-secret";

function sign(body: string): string {
  return crypto.createHmac("sha256", SECRET).update(body).digest("hex");
}

function request(body: string, signature?: string): Request {
  return new Request("http://localhost/api/webhooks/payment", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(signature ? { "x-webhook-signature": signature } : {}),
    },
    body,
  });
}

beforeEach(() => {
  payment.findFirst.mockReset();
  process.env.PAYMENT_WEBHOOK_SECRET = SECRET;
});

describe("payment webhook", () => {
  it("refuses to run when no secret is configured", async () => {
    delete process.env.PAYMENT_WEBHOOK_SECRET;
    const res = await POST(request("{}", "anything"));
    expect(res.status).toBe(503);
  });

  it("rejects a missing or wrong signature", async () => {
    expect((await POST(request("{}"))).status).toBe(401);
    expect((await POST(request("{}", "deadbeef"))).status).toBe(401);
    expect(payment.findFirst).not.toHaveBeenCalled();
  });

  it("rejects a signed but malformed body", async () => {
    const body = "not json";
    const res = await POST(request(body, sign(body)));
    expect(res.status).toBe(400);
  });

  it("answers 404 for an unknown order", async () => {
    payment.findFirst.mockResolvedValue(null);
    const body = JSON.stringify({ order_id: "order_1", payment_id: "pay_1", payment_status: "SUCCESS" });
    const res = await POST(request(body, sign(body)));
    expect(res.status).toBe(404);
  });

  it("is idempotent for an already paid order", async () => {
    payment.findFirst.mockResolvedValue({ id: "pay_1", status: "PAID" });
    const body = JSON.stringify({ order_id: "order_1", payment_id: "pay_1", payment_status: "SUCCESS" });
    const res = await POST(request(body, sign(body)));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ status: "ALREADY_PROCESSED" });
  });

  it("ignores non-success events without touching the payment", async () => {
    const body = JSON.stringify({ order_id: "order_1", payment_id: "pay_1", payment_status: "FAILED" });
    const res = await POST(request(body, sign(body)));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ignored: true });
    expect(payment.findFirst).not.toHaveBeenCalled();
  });
});
