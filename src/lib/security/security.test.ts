import { describe, expect, it, beforeAll } from "vitest";
import {
  decryptToken,
  encryptToken,
  hashSecret,
  verifySecret,
} from "./crypto";
import {
  createSessionToken,
  verifySessionToken,
} from "../auth/session";
import {
  checkIpRateLimit,
  computeLockoutUpdate,
  isAccountLocked,
  MAX_ACCOUNT_FAILED_ATTEMPTS,
} from "../auth/rate-limit";

beforeAll(() => {
  process.env.ENCRYPTION_KEY =
    "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
  process.env.SESSION_SECRET =
    "abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789";
});

describe("Security, Hashing, Encryption & Sessions", () => {
  it("hashes 4-digit Leader PINs securely and never stores plain text", async () => {
    const pin = "4829";
    const hash = await hashSecret(pin);
    expect(hash).not.toBe(pin);
    expect(hash.startsWith("$2")).toBe(true);
    expect(await verifySecret(pin, hash)).toBe(true);
    expect(await verifySecret("0000", hash)).toBe(false);
  });

  it("encrypts and decrypts Google OAuth refresh tokens with AES-256-GCM", () => {
    const refreshToken = "1//0gFakeRefreshTokenForTesting";
    const encrypted = encryptToken(refreshToken);
    expect(encrypted).not.toContain(refreshToken);
    expect(encrypted.split(":")).toHaveLength(3);
    expect(decryptToken(encrypted)).toBe(refreshToken);
  });

  it("creates and verifies signed JWT sessions with role isolation", async () => {
    const token = await createSessionToken({
      sub: "leader-123",
      role: "LEADER",
      username: "rahul_nexus",
      displayName: "Rahul Sharma",
    });

    const verified = await verifySessionToken(token);
    expect(verified).toEqual({
      sub: "leader-123",
      role: "LEADER",
      username: "rahul_nexus",
      displayName: "Rahul Sharma",
    });

    const tampered = await verifySessionToken(token + "x");
    expect(tampered).toBeNull();
  });

  it("enforces account lockout after repeated failed attempts", () => {
    const beforeLock = computeLockoutUpdate(MAX_ACCOUNT_FAILED_ATTEMPTS - 2);
    expect(beforeLock.locked_until).toBeNull();

    const atLock = computeLockoutUpdate(MAX_ACCOUNT_FAILED_ATTEMPTS - 1);
    expect(atLock.locked_until).not.toBeNull();
    expect(isAccountLocked(atLock.locked_until)).toBe(true);
  });

  it("enforces IP rate limiting", () => {
    const key = `test-ip-${Date.now()}`;
    for (let i = 0; i < 20; i++) {
      expect(checkIpRateLimit(key).allowed).toBe(true);
    }
    const blocked = checkIpRateLimit(key);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });
});
