import { describe, expect, it } from "vitest";
import { isSessionVersionStale } from "@/lib/session-version";

describe("session version", () => {
  it("accepts a token with the current version", () => {
    expect(isSessionVersionStale(3, 3)).toBe(false);
  });

  it("rejects a token from before a password change", () => {
    expect(isSessionVersionStale(2, 3)).toBe(true);
  });

  it("rejects a token that carries no version", () => {
    expect(isSessionVersionStale(undefined, 0)).toBe(true);
  });
});
