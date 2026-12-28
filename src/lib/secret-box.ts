import "server-only";
import crypto from "crypto";

const PREFIX = "enc:v1:";

function getEncryptionKey(): Buffer | null {
  const raw = process.env.WHATSAPP_ENCRYPTION_KEY?.trim();
  if (!raw) return null;
  // Derive a consistent 32-byte key from any strong secret string
  return crypto.createHash("sha256").update(raw).digest();
}

export function isEncryptionConfigured(): boolean {
  return Boolean(process.env.WHATSAPP_ENCRYPTION_KEY?.trim());
}

/**
 * Encrypts a sensitive secret using AES-256-GCM before storing it in the database.
 * Requires WHATSAPP_ENCRYPTION_KEY to be set in the environment.
 */
export function encryptSecret(plaintext: string): string {
  const key = getEncryptionKey();
  if (!key) {
    throw new Error(
      "WHATSAPP_ENCRYPTION_KEY is not configured. Set it in your environment variables before saving API keys."
    );
  }
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString("base64url")}.${authTag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

/**
 * Decrypts a secret produced by encryptSecret.
 * Legacy plaintext rows (without the enc:v1: prefix) are returned as-is so
 * existing gyms keep working until their credentials are re-saved.
 */
export function decryptSecret(stored: string): string {
  if (!stored || !stored.startsWith(PREFIX)) return stored;
  const key = getEncryptionKey();
  if (!key) {
    throw new Error("WHATSAPP_ENCRYPTION_KEY is missing and an encrypted secret cannot be decrypted.");
  }
  const body = stored.slice(PREFIX.length);
  const parts = body.split(".");
  if (parts.length !== 3) {
    throw new Error("Malformed encrypted secret.");
  }
  const [ivB64, tagB64, dataB64] = parts;
  const iv = Buffer.from(ivB64, "base64url");
  const authTag = Buffer.from(tagB64, "base64url");
  const data = Buffer.from(dataB64, "base64url");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}
