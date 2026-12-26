import "@/components/admin-font";
import Link from "next/link";
import { UserPlus } from "lucide-react";
import { getUser } from "@/lib/auth";
import { sha256 } from "@/lib/crypto";
import { read } from "@/lib/db";
import { acceptInvite } from "@/app/app/actions";
import { ActionForm } from "@/components/form";
import { CrmMark } from "@/components/crm-mark";
import { buttonClass } from "@/components/ui";

export const metadata = { title: "Join a CRM", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** The private link in an invite. Opening it with the invited email is what lets the person in. */
export default async function Join({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const hash = token ? sha256(token) : "";
  const crm = hash ? read().crms.find((c) => c.members.some((m) => m.inviteHash === hash)) : undefined;
  const invite = crm?.members.find((m) => m.inviteHash === hash);
  const valid = !!crm && !!invite?.inviteExpires && new Date(invite.inviteExpires) > new Date();
  const user = await getUser();
  const next = `/join?token=${encodeURIComponent(token)}`;
  const right = !!user && !!invite && user.email.toLowerCase() === invite.email.toLowerCase();

  return (
    <main id="main" className="day grid place-items-center px-4 py-10">
      <div className="rounded-[30px] bg-white p-8 sm:p-10 w-full max-w-[480px]">
        {!valid ? (
          <>
            <UserPlus className="size-8 text-ink-2" />
            <h1 className="mt-5 text-[26px] leading-tight tracking-[-0.03em]">This invite link doesn&rsquo;t work any more</h1>
            <p className="text-muted mt-2 text-[15.5px] leading-relaxed">Invite links last 14 days and work once. If you already joined, just sign in. Otherwise ask whoever invited you to send a new one.</p>
            <Link href="/app" className={buttonClass("secondary", "md", "mt-6")}>Go to BeyonCRM</Link>
          </>
        ) : (
          <>
            <CrmMark name={crm.name} color={crm.color} className="size-14 rounded-[18px] text-[23px]" />
            <h1 className="mt-5 text-[26px] leading-tight tracking-[-0.03em]">Join {crm.name}</h1>
            <p className="text-muted mt-2 text-[15.5px] leading-relaxed">You&rsquo;re invited as {invite!.role === "viewer" ? "a viewer" : `an ${invite!.role}`} with <b className="font-medium text-ink-2 break-all">{invite!.email}</b>.</p>
            {right ? (
              <ActionForm action={acceptInvite} hidden={{ token }} submit={`Open ${crm.name}`} className="mt-6" />
            ) : user ? (
              <p className="mt-6 text-[15px] text-ink-2">You&rsquo;re signed in as <b className="font-medium break-all">{user.email}</b>. Sign out, then open this link again with the invited email.</p>
            ) : (
              <div className="mt-6 flex flex-wrap gap-2">
                <Link href={`/signup?next=${encodeURIComponent(next)}`} className={buttonClass("primary", "md")}>Create your account</Link>
                <Link href={`/login?next=${encodeURIComponent(next)}`} className={buttonClass("secondary", "md")}>I have an account</Link>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
