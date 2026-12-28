import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), findFirst: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
  auditLog: { create: vi.fn().mockResolvedValue({}) },
}));
const authMock = vi.hoisted(() => vi.fn());
const rateLimit = vi.hoisted(() => ({
  getClientIp: vi.fn(),
  checkRateLimit: vi.fn(),
  resetRateLimit: vi.fn(),
}));
const bcryptMock = vi.hoisted(() => ({
  compare: vi.fn(),
  hash: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ default: db }));
vi.mock("@/lib/auth", () => ({ auth: authMock }));
vi.mock("@/lib/ratelimit", () => rateLimit);
vi.mock("bcryptjs", () => ({ default: bcryptMock }));

import { POST as changePassword } from "@/app/api/auth/password/change/route";
import { POST as resetPassword } from "@/app/api/auth/password/reset/route";

const NEW_PASSWORD = "NewStrongPass123!";

function changeRequest(body: unknown): Request {
  return new Request("http://localhost/api/auth/password/change", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  db.user.findUnique.mockReset();
  db.user.findFirst.mockReset();
  db.user.update.mockReset();
  db.user.updateMany.mockReset().mockResolvedValue({ count: 1 });
  db.auditLog.create.mockReset().mockResolvedValue({});
  authMock.mockReset();
  rateLimit.getClientIp.mockReset().mockResolvedValue("203.0.113.7");
  rateLimit.checkRateLimit.mockReset().mockResolvedValue({
    success: true,
    limit: 5,
    remaining: 4,
    reset: 0,
    retryAfterSeconds: 0,
  });
  rateLimit.resetRateLimit.mockReset().mockResolvedValue(undefined);
  bcryptMock.compare.mockReset();
  bcryptMock.hash.mockReset().mockResolvedValue("new-hash");
});

describe("password change", () => {
  it("refuses a request without a session", async () => {
    authMock.mockResolvedValue(null);
    const res = await changePassword(changeRequest({ currentPassword: "old", newPassword: NEW_PASSWORD }));
    expect(res.status).toBe(401);
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it("limits repeated attempts", async () => {
    authMock.mockResolvedValue({ user: { id: "user_1" } });
    rateLimit.checkRateLimit.mockResolvedValue({
      success: false,
      limit: 5,
      remaining: 0,
      reset: 0,
      retryAfterSeconds: 600,
    });
    const res = await changePassword(changeRequest({ currentPassword: "old", newPassword: NEW_PASSWORD }));
    expect(res.status).toBe(429);
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it("rejects a wrong current password and does not update", async () => {
    authMock.mockResolvedValue({ user: { id: "user_1" } });
    db.user.findUnique.mockResolvedValue({
      id: "user_1",
      password: "old-hash",
      status: "ACTIVE",
      deletedAt: null,
    });
    bcryptMock.compare.mockResolvedValue(false);

    const res = await changePassword(changeRequest({ currentPassword: "wrong", newPassword: NEW_PASSWORD }));
    expect(res.status).toBe(400);
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it("bumps the session version so old tokens stop working", async () => {
    authMock.mockResolvedValue({ user: { id: "user_1" } });
    db.user.findUnique.mockResolvedValue({
      id: "user_1",
      password: "old-hash",
      status: "ACTIVE",
      deletedAt: null,
    });
    bcryptMock.compare.mockResolvedValue(true);

    const res = await changePassword(
      changeRequest({ currentPassword: "old", newPassword: NEW_PASSWORD })
    );
    expect(res.status).toBe(200);
    expect(db.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ sessionVersion: { increment: 1 } }),
      })
    );
    expect(rateLimit.resetRateLimit).toHaveBeenCalled();
  });
});

describe("password reset", () => {
  it("bumps the session version so old tokens stop working", async () => {
    db.user.findFirst.mockResolvedValue({
      id: "user_1",
      resetTokenExpires: new Date(Date.now() + 60_000),
    });

    const res = await resetPassword(
      new Request("http://localhost/api/auth/password/reset", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: "valid-token", password: NEW_PASSWORD }),
      })
    );

    expect(res.status).toBe(200);
    expect(db.user.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ sessionVersion: { increment: 1 } }),
      })
    );
  });
});
