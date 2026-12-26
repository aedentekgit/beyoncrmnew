import "server-only";
import { cookies } from "next/headers";
import { hmac, safeEqual, sha256 } from "./crypto";
import type { Session, User } from "./types";

/**
 * Signed cookies for the platform's own admin (see lib/admin). They need no database row: each carries
 * the email, an expiry and a fingerprint of the current admin password hash and 2FA secret, so
 * re-running admin:setup signs every admin session out.
 *
 * Two kinds:
 *   "admin-session"  the /admin console (cookie sent to /admin only)
 *   "super-admin"    super admin mode: opens any customer's CRM as if they owned it. Started from the
 *                    console, short-lived, and every action is logged with "(super admin)".
 */
export const adminEnv = () => ({
  email: (process.env.BEYONCRM_ADMIN_EMAIL || "").trim().toLowerCase(),
  hash: (process.env.BEYONCRM_ADMIN_PASSWORD_HASH || "").trim(),
  totp: (process.env.BEYONCRM_ADMIN_TOTP_SECRET || "").trim(),
});
export const adminConfigured = () => { const e = adminEnv(); return !!e.email && !!e.hash; };

type Purpose = "admin-session" | "super-admin";
const fingerprint = () => sha256(`${adminEnv().hash}|${adminEnv().totp}`).slice(0, 16);

export function makeAdminToken(purpose: Purpose, email: string, hours: number) {
  const payload = `${email}|${Date.now() + hours * 3_600_000}|${fingerprint()}`;
  return `${Buffer.from(payload).toString("base64url")}.${hmac(purpose, payload)}`;
}

export function readAdminToken(purpose: Purpose, token: string | undefined): { email: string } | null {
  if (!token || !adminConfigured()) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const payload = Buffer.from(body, "base64url").toString();
  if (!safeEqual(sig, hmac(purpose, payload))) return null;
  const [email, exp, fp] = payload.split("|");
  if (email !== adminEnv().email || !(Number(exp) > Date.now()) || fp !== fingerprint()) return null;
  return { email };
}

// ---- Super admin mode ---------------------------------------------------------------------

export const SUPER_COOKIE = "bcrm_superadmin";
export const SUPER_HOURS = 4;

/** The admin's email while super admin mode is on in this browser, else null. Safe outside a request. */
export async function superAdminEmail(): Promise<string | null> {
  const jar = await cookies().catch(() => null);
  return readAdminToken("super-admin", jar?.get(SUPER_COOKIE)?.value)?.email ?? null;
}

/** Only call after checking the admin console session. */
export async function startSuperAdmin(email: string) {
  (await cookies()).set(SUPER_COOKIE, makeAdminToken("super-admin", email, SUPER_HOURS), {
    httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/", maxAge: SUPER_HOURS * 3600,
  });
}

export async function endSuperAdmin() {
  (await cookies()).set(SUPER_COOKIE, "", { path: "/", maxAge: 0 });
}

/** A stand-in for a signed-in customer. It is never stored: there is no account row to steal or edit. */
export function superAdminSession(email: string): { session: Session; user: User } {
  const at = new Date().toISOString();
  return {
    user: { id: "superadmin", email, name: "Super admin", passwordHash: "", mfaEnabled: true, emailVerified: true, createdAt: at, superAdmin: true },
    session: { id: "superadmin", userId: "superadmin", createdAt: at, lastSeenAt: at, expiresAt: at, mfaPassed: true },
  };
}
