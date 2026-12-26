"use client";
import { adminSearch } from "@/app/admin/actions";
import { CommandPalette, type PaletteHit } from "./command-palette";

const PAGES: (PaletteHit & { words: string })[] = [
  { kind: "Page", title: "CRMs", sub: "Every customer's CRM", href: "/admin/crms", words: "crm customers" },
  { kind: "Page", title: "CRMs that are offline", sub: "Published, but without a paid plan", href: "/admin/crms?status=offline", words: "offline unpaid plan" },
  { kind: "Page", title: "Users", sub: "Every account", href: "/admin/users", words: "users people accounts customers" },
  { kind: "Page", title: "Unconfirmed emails", sub: "Accounts that haven't confirmed", href: "/admin/users?email=unconfirmed", words: "unconfirmed email verify" },
  { kind: "Page", title: "Plans", sub: "Prices and limits", href: "/admin/plans", words: "plans pricing prices limits modules free starter pro business" },
  { kind: "Page", title: "Activity", sub: "Everything that happened", href: "/admin/activity", words: "activity audit log history" },
  { kind: "Page", title: "Failed sign-ins", sub: "In Activity", href: "/admin/activity?kind=failed", words: "failed login sign in security" },
  { kind: "Setting", title: "AI keys", sub: "Gemini and Claude", href: "/admin/integrations?service=gemini", words: "ai gemini claude anthropic key" },
  { kind: "Setting", title: "Email", sub: "Resend", href: "/admin/integrations?service=resend", words: "email resend mail smtp" },
  { kind: "Setting", title: "Payments", sub: "Paddle and Stripe", href: "/admin/integrations?service=paddle", words: "payments paddle stripe billing price" },
  { kind: "Setting", title: "Backups", sub: "Make, download or restore", href: "/admin/system#backups", words: "backup restore download system" },
];

const search = async (q: string): Promise<PaletteHit[]> => (await adminSearch(q)).map((h) => ({ ...h, round: h.kind === "User" }));

/** Ctrl K (or /): one search for customers, CRMs, pages and settings. */
export function AdminCommand() {
  return <CommandPalette fixed={PAGES} remote={search} placeholder="Find a CRM, a person or a setting" />;
}
