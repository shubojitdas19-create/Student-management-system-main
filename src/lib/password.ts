import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const SCRYPT_PREFIX = "scrypt$";
const KEY_LENGTH = 64;

export function hashPassword(plainPassword: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(plainPassword, salt, KEY_LENGTH).toString("hex");
  return `${SCRYPT_PREFIX}${salt}$${derived}`;
}

export function verifyPassword(
  plainPassword: string,
  storedValue: string
): { valid: boolean; needsRehash: boolean } {
  if (!plainPassword || !storedValue) {
    return { valid: false, needsRehash: false };
  }

  if (storedValue.startsWith(SCRYPT_PREFIX)) {
    const parts = storedValue.split("$");
    if (parts.length !== 3) {
      return { valid: false, needsRehash: false };
    }
    const [, saltHex, hashHex] = parts;
    if (!saltHex || !hashHex) {
      return { valid: false, needsRehash: false };
    }

    try {
      const expected = Buffer.from(hashHex, "hex");
      const actual = scryptSync(plainPassword, saltHex, expected.length);
      if (expected.length !== actual.length) {
        return { valid: false, needsRehash: false };
      }
      return {
        valid: timingSafeEqual(expected, actual),
        needsRehash: false,
      };
    } catch {
      return { valid: false, needsRehash: false };
    }
  }

  // Legacy plaintext compatibility: constant-time compare + trigger automatic DB upgrade
  const a = Buffer.from(plainPassword, "utf8");
  const b = Buffer.from(storedValue, "utf8");
  if (a.length !== b.length) {
    return { valid: false, needsRehash: false };
  }
  const valid = timingSafeEqual(a, b);
  return { valid, needsRehash: valid };
}
