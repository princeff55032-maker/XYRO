import { beforeEach, describe, expect, it, vi } from "vitest";

// Force the database path to fail so the in-memory fallback is exercised.
vi.mock("@/lib/db", () => ({
  default: {
    $queryRaw: vi.fn().mockRejectedValue(new Error("db offline in test")),
    rateLimitRecord: { delete: vi.fn().mockResolvedValue({}) },
  },
}));

import { checkRateLimit, resetRateLimit } from "@/lib/ratelimit";

beforeEach(async () => {
  await resetRateLimit("test:limit");
  await resetRateLimit("test:clean");
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("checkRateLimit", () => {
  it("allows requests up to the limit and blocks after it", async () => {
    const first = await checkRateLimit("test:limit", 2, 60);
    const second = await checkRateLimit("test:limit", 2, 60);
    const third = await checkRateLimit("test:limit", 2, 60);

    expect(first.success).toBe(true);
    expect(first.remaining).toBe(1);
    expect(second.success).toBe(true);
    expect(second.remaining).toBe(0);
    expect(third.success).toBe(false);
    expect(third.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("counts each key separately", async () => {
    await checkRateLimit("test:limit", 1, 60);
    const other = await checkRateLimit("test:other", 1, 60);
    expect(other.success).toBe(true);
  });

  it("clears the counter on reset", async () => {
    await checkRateLimit("test:clean", 1, 60);
    expect((await checkRateLimit("test:clean", 1, 60)).success).toBe(false);

    await resetRateLimit("test:clean");
    expect((await checkRateLimit("test:clean", 1, 60)).success).toBe(true);
  });
});
