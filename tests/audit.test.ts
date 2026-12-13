import { beforeEach, describe, expect, it, vi } from "vitest";

const headerStore = vi.hoisted(() => new Map<string, string>());
const create = vi.hoisted(() => vi.fn());

vi.mock("next/headers", () => ({
  headers: async () => ({ get: (key: string) => headerStore.get(key.toLowerCase()) ?? null }),
}));

vi.mock("@/lib/db", () => ({
  default: { auditLog: { create } },
}));

import { logAuditEvent } from "@/lib/audit";

function lastWritten() {
  return create.mock.calls[create.mock.calls.length - 1][0].data;
}

beforeEach(() => {
  headerStore.clear();
  create.mockReset().mockResolvedValue({});
});

describe("audit log", () => {
  it("does not trust a spoofed first x-forwarded-for entry", async () => {
    headerStore.set("x-forwarded-for", "6.6.6.6, 10.0.0.9");
    await logAuditEvent({
      userId: "user_1",
      action: "TEST",
      resource: "member",
      resourceId: "m_1",
    });
    expect(lastWritten().ipAddress).toBe("10.0.0.9");
  });

  it("prefers the platform client IP header", async () => {
    headerStore.set("x-forwarded-for", "6.6.6.6");
    headerStore.set("cf-connecting-ip", "198.51.100.4");
    await logAuditEvent({
      userId: "user_1",
      action: "TEST",
      resource: "member",
    });
    expect(lastWritten().ipAddress).toBe("198.51.100.4");
  });

  it("redacts passwords and personal data", async () => {
    await logAuditEvent({
      userId: "user_1",
      action: "MEMBER_UPDATED",
      resource: "member",
      metadata: {
        password: "plain-text",
        phone: "+91 99999 00000",
        address: "12 Main Road",
        gstin: "27AAAAA0000A1Z5",
        email: "member@example.test",
      },
    });

    const metadata = lastWritten().metadata as Record<string, unknown>;
    expect(metadata.password).toBe("[REDACTED]");
    expect(metadata.phone).toBe("[REDACTED]");
    expect(metadata.address).toBe("[REDACTED]");
    expect(metadata.gstin).toBe("[REDACTED]");
    expect(metadata.email).toBe("member@example.test");
  });

  it("redacts sensitive keys inside before and after snapshots", async () => {
    await logAuditEvent({
      userId: "user_1",
      action: "MEMBER_UPDATED",
      resource: "member",
      before: { phone: "+91 99999 00000" },
      after: { phone: "+91 88888 00000" },
    });

    const metadata = lastWritten().metadata as Record<string, unknown>;
    expect(metadata).toEqual({
      _before: { phone: "[REDACTED]" },
      _after: { phone: "[REDACTED]" },
    });
  });
});
