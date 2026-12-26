import "server-only";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { audit } from "./audit";
import { adminConfigured, adminEnv as env, makeAdminToken, readAdminToken, SUPER_COOKIE } from "./admin-token";
import { safeEqual, sha256, verifyEnvPassword, verifyTotp } from "./crypto";
import { formatDate, isTimeZone, type DateFormat } from "./format";

/**
 * The product owner's admin sign-in. It is separate from customer accounts: no sign-up, no row
 * in the users list. The login lives only in the server's environment (written by
 * `npm run admin:setup`):
 *   BEYONCRM_ADMIN_EMAIL          who signs in
 *   BEYONCRM_ADMIN_PASSWORD_HASH  scrypt hash of the password (never the password itself)
 *   BEYONCRM_ADMIN_TOTP_SECRET    authenticator-app secret for two-factor (recommended)
 *   BEYONCRM_ADMIN_TIMEZONE       time zone for dates in the dashboard (optional)
 * With no email or hash set, /admin doesn't exist (404).
 */
export interface Admin { email: string }

export const ADMIN_COOKIE = "bcrm_admin";
const SESSION_HOURS = 12;

export { adminConfigured };
export const adminTwoFactor = () => !!env().totp;

/** How the dashboard shows dates: day-first, in Indian time unless BEYONCRM_ADMIN_TIMEZONE names another zone. */
export function adminLocale(): { dateFormat: DateFormat; timeZone: string } {
  const tz = process.env.BEYONCRM_ADMIN_TIMEZONE;
  return { dateFormat: "dmy", timeZone: tz && isTimeZone(tz) ? tz : "Asia/Kolkata" };
}

/** A moment as the console shows it, 12-hour with the zone named: { date: "26/12/2026", time: "3:03 PM IST", full: "26/12/2026, 3:03 PM IST" }. */
export function adminTime(iso: string) {
  const loc = adminLocale(), date = formatDate(iso, loc), d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { date, time: "", full: date };
  // en-IN is the locale that says "IST"; others would print GMT+5:30.
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-IN", { timeZone: loc.timeZone, hour: "numeric", minute: "2-digit", hourCycle: "h12", timeZoneName: "short" }).formatToParts(d).map((x) => [x.type, x.value]));
  const time = `${p.hour}:${p.minute} ${p.dayPeriod.toUpperCase()} ${p.timeZoneName}`;
  return { date, time, full: `${date}, ${time}` };
}

export async function currentAdmin(): Promise<Admin | null> {
  return readAdminToken("admin-session", (await cookies()).get(ADMIN_COOKIE)?.value);
}

/** For dashboard pages: not configured → 404; not signed in → the admin sign-in page. */
export async function requireAdmin(next = "/admin"): Promise<Admin> {
  if (!adminConfigured()) notFound();
  const admin = await currentAdmin();
  if (!admin) redirect(`/admin/login?next=${encodeURIComponent(next)}`);
  return admin;
}

/** For admin actions: the same check, but it never redirects. */
export async function requireAdminAction(): Promise<Admin> {
  const admin = adminConfigured() ? await currentAdmin() : null;
  if (!admin) throw new Error("Your admin session has ended. Sign in again.");
  return admin;
}

/** Checks the admin login. Returns an error message, or null when it's right. */
export function checkAdminLogin(email: string, password: string, code: string): string | null {
  const e = env();
  if (!adminConfigured()) return "Admin sign-in isn't set up on this server.";
  // Check everything, then answer the same way whatever was wrong, so nothing is revealed.
  const emailOk = safeEqual(sha256(email.trim().toLowerCase()), sha256(e.email));
  const passOk = verifyEnvPassword(password, e.hash);
  const codeOk = !e.totp || verifyTotp(e.totp, code);
  if (!emailOk || !passOk) return "That email and password don't match.";
  if (!codeOk) return e.totp && !code.trim() ? "Enter the 6-digit code from your authenticator app." : "That code didn't work. Use the newest one in your authenticator app.";
  return null;
}

export async function startAdminSession(email: string) {
  (await cookies()).set(ADMIN_COOKIE, makeAdminToken("admin-session", email.trim().toLowerCase(), SESSION_HOURS), {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/admin",
    maxAge: SESSION_HOURS * 3600,
  });
}

export async function endAdminSession() {
  const jar = await cookies();
  jar.set(ADMIN_COOKIE, "", { path: "/admin", maxAge: 0 });
  // Leaving the console also ends super admin mode.
  jar.set(SUPER_COOKIE, "", { path: "/", maxAge: 0 });
}

/** Every admin action lands in the audit log as "admin.<action>", with no CRM attached. */
export function adminAudit(admin: Admin, action: string, target?: string, meta?: Record<string, unknown>) {
  return audit(null, admin.email, `admin.${action}`, target, meta);
}
