import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { decryptSecret, encryptSecret, isEncryptionConfigured } from "@/lib/secret-box";

describe("secret-box (AES-256-GCM)", () => {
  const ORIGINAL_KEY = process.env.WHATSAPP_ENCRYPTION_KEY;

  beforeEach(() => {
    process.env.WHATSAPP_ENCRYPTION_KEY = "test-whatsapp-encryption-key-material-32bytes";
  });

  afterEach(() => {
    if (ORIGINAL_KEY === undefined) {
      delete process.env.WHATSAPP_ENCRYPTION_KEY;
    } else {
      process.env.WHATSAPP_ENCRYPTION_KEY = ORIGINAL_KEY;
    }
  });

  it("encrypts and decrypts secrets round-trip with unique IVs", () => {
    const plain = "EAAGm0PX4ZCpsBA-secret-meta-token";
    const c1 = encryptSecret(plain);
    const c2 = encryptSecret(plain);

    expect(c1.startsWith("enc:v1:")).toBe(true);
    expect(c1).not.toBe(c2);
    expect(c1).not.toContain(plain);
    expect(decryptSecret(c1)).toBe(plain);
    expect(decryptSecret(c2)).toBe(plain);
  });

  it("detects tampering on encrypted values", () => {
    const encrypted = encryptSecret("super-secret-token");
    const tampered = `${encrypted.slice(0, -2)}AA`;
    expect(() => decryptSecret(tampered)).toThrow();
  });

  it("passes legacy plaintext secrets through unchanged", () => {
    expect(decryptSecret("legacy-plaintext-key")).toBe("legacy-plaintext-key");
  });

  it("throws when encrypting without WHATSAPP_ENCRYPTION_KEY", () => {
    delete process.env.WHATSAPP_ENCRYPTION_KEY;
    expect(isEncryptionConfigured()).toBe(false);
    expect(() => encryptSecret("secret")).toThrow(/WHATSAPP_ENCRYPTION_KEY/);
  });
});
