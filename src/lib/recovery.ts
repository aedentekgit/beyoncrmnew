import "server-only";
import crypto from "node:crypto";
import { hmac } from "./crypto";

/**
 * One-time codes for someone who lost their authenticator app. Digits only, so phones show the number
 * pad. Stored as keyed hashes: a copy of the database alone isn't enough to work them out.
 */
const clean = (code: string) => code.replace(/\D/g, "");
const hash = (userId: string, code: string) => hmac("mfa-recovery", `${userId}|${clean(code)}`);

export function newRecoveryCodes(userId: string): { codes: string[]; hashes: string[] } {
  const codes = Array.from({ length: 8 }, () => {
    const d = crypto.randomInt(0, 1e10).toString().padStart(10, "0");
    return `${d.slice(0, 5)}-${d.slice(5)}`;
  });
  return { codes, hashes: codes.map((c) => hash(userId, c)) };
}

/** The stored hash this code uses up, or null when it isn't one of them. */
export function matchRecoveryCode(userId: string, stored: string[] | undefined, code: string): string | null {
  if (clean(code).length !== 10) return null;
  const h = hash(userId, code);
  return stored?.includes(h) ? h : null;
}
