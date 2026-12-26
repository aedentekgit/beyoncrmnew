import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { consumeTokenData } from "@/lib/auth";
import { mutate } from "@/lib/db";
import { audit } from "@/lib/audit";
import { changeUserEmail } from "@/lib/saas-core";

export const metadata = { title: "Confirm your new email" };
export const dynamic = "force-dynamic";

/**
 * Applies a requested email change. Memberships, task assignments, notifications and authorship
 * are stored by email, so they move to the new address too; the audit log keeps the old one.
 */
export default async function VerifyEmail({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const t = await consumeTokenData(token, "email");
  const result = t?.data
    ? await mutate((db) => {
        return changeUserEmail(db, t.userId, t.data!);
      })
    : { error: "This link has expired or was already used." };

  if ("next" in result && result.next) await audit(null, result.next, "email.changed", result.old!.replace(/(.).+@/, "$1•••@"));

  return "error" in result ? (
    <>
      <h1 className="text-[28px] font-semibold tracking-[-0.025em]">Email not changed</h1>
      <p className="text-muted mt-1.5 mb-8">{result.error} You can ask for a new link in Settings.</p>
      <Link href="/app/settings" className="text-ink font-medium underline underline-offset-4">Go to Settings</Link>
    </>
  ) : (
    <>
      <CheckCircle2 className="size-9 text-mint mb-4" />
      <h1 className="text-[28px] font-semibold tracking-[-0.025em]">Email changed</h1>
      <p className="text-muted mt-1.5 mb-8">You now sign in with <span className="text-ink-2 font-medium">{result.next}</span>. Your CRMs and teams moved with you.</p>
      <Link href="/app/settings" className="text-ink font-medium underline underline-offset-4">Back to Settings</Link>
    </>
  );
}
