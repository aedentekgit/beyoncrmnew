import "server-only";
import { cookies, headers } from "next/headers";

/** Which version of the website someone gets: India (rupees, PAN) or everywhere else (dollars, tax ID). */
export interface Market { india: boolean; /** False when nothing said where the visitor is, so the browser may still correct it. */ sure: boolean }

/** What the visitor chose comes first, then the country a proxy such as Cloudflare reports. Without either it's India, the home market. */
export async function market(): Promise<Market> {
  const chosen = (await cookies()).get("market")?.value;
  if (chosen === "in" || chosen === "intl") return { india: chosen === "in", sure: true };
  const h = await headers(), country = (h.get("cf-ipcountry") || h.get("x-vercel-ip-country") || h.get("x-country-code") || "").toUpperCase();
  // Cloudflare says XX or T1 when it doesn't know.
  return /^[A-Z]{2}$/.test(country) && country !== "XX" ? { india: country === "IN", sure: true } : { india: true, sure: false };
}
