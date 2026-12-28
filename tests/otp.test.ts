import { afterEach, describe, expect, it, vi } from "vitest";

const emailOtp = vi.hoisted(() => ({
  deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
  create: vi.fn().mockResolvedValue({}),
  findFirst: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
}));

const sendAppEmail = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

vi.mock("@/lib/db", () => ({
  default: { emailOtp },
}));

vi.mock("@/lib/email", () => ({
  sendAppEmail,
}));

import {
  createLogin2faChallengeToken,
  generateAndSendEmailOtp,
  maskEmail,
  verifyLogin2faChallengeToken,
} from "@/lib/otp";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("maskEmail", () => {
  it("keeps the domain and hides most of the local part", () => {
    expect(maskEmail("aarav.sharma@gmail.com")).toBe("aa********ma@gmail.com");
    expect(maskEmail("ab@gmail.com")).toBe("a***@gmail.com");
  });

  it("returns input that is not an email unchanged", () => {
    expect(maskEmail("not-an-email")).toBe("not-an-email");
  });
});

describe("generateAndSendEmailOtp", () => {
  it("never writes the code or the email address to the log", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});

    const result = await generateAndSendEmailOtp({
      email: "member@xyro.test",
      type: "LOGIN_2FA",
      userName: "Member",
    });

    expect(result.ok).toBe(true);

    const html = sendAppEmail.mock.calls[0][0].html as string;
    const code = html.match(/letter-spacing: 8px; color: #8B5E34;">(\d{6})</)?.[1];
    expect(code).toMatch(/^\d{6}$/);

    const logged = log.mock.calls.flat().join(" ");
    expect(logged).not.toContain(code as string);
    expect(logged).not.toContain("member@xyro.test");
    expect(logged).toContain("dispatched");
  });

  it("HTML-escapes userName in outbound OTP email HTML", async () => {
    await generateAndSendEmailOtp({
      email: "member@xyro.test",
      type: "SIGNUP",
      userName: '<script>alert("xss")</script>',
    });

    const html = sendAppEmail.mock.calls[sendAppEmail.mock.calls.length - 1][0].html as string;
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });
});

describe("2FA challenge token", () => {
  it("round-trips the user id and email", () => {
    const token = createLogin2faChallengeToken({ userId: "user_1", email: "A@Example.com" });
    const result = verifyLogin2faChallengeToken(token);
    expect(result.valid).toBe(true);
    expect(result.payload).toEqual({ userId: "user_1", email: "a@example.com" });
  });

  it("rejects a tampered payload", () => {
    const token = createLogin2faChallengeToken({ userId: "user_1", email: "a@example.com" });
    const [payload, signature] = token.split(".");
    const forged = Buffer.from(
      JSON.stringify({ userId: "admin", email: "a@example.com", exp: 9999999999, nonce: "x" })
    ).toString("base64url");
    expect(verifyLogin2faChallengeToken(`${forged}.${signature}`).valid).toBe(false);
    expect(verifyLogin2faChallengeToken(`${payload}.${signature}x`).valid).toBe(false);
  });

  it("rejects malformed tokens", () => {
    expect(verifyLogin2faChallengeToken("").valid).toBe(false);
    expect(verifyLogin2faChallengeToken("only-one-part").valid).toBe(false);
  });
});
