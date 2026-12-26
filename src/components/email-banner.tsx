"use client";
import { usePathname } from "next/navigation";
import { MailWarning } from "lucide-react";
import { resendVerification } from "@/app/app/actions";
import { ActionForm } from "./form";

/** Asks for the email to be confirmed, on every page but Home, which lists it among today's things. */
export function EmailBanner({ email, canSend }: { email: string; canSend: boolean }) {
  if (usePathname() === "/app") return null;
  return (
    <div className="page-w pt-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[20px] bg-[#fff4dc] px-4 py-3 text-[14px] text-[#6b4200]">
        <MailWarning className="size-[18px] shrink-0" />
        <span className="flex-1 min-w-[min(100%,240px)] leading-snug">
          <span className="font-medium">Confirm your email.</span>{" "}
          {canSend ? <>Open the link we sent to {email}.</> : <>We can&rsquo;t send emails right now. Write to <a href="mailto:support@beyoncrm.app" className="underline underline-offset-2">support</a> and we&rsquo;ll confirm it for you.</>}
        </span>
        {canSend && <ActionForm action={resendVerification} submit="Send a new link" variant="secondary" inline compact className="[&_button]:!h-9 [&_button]:!px-4 [&_button]:!text-[13.5px]" />}
      </div>
    </div>
  );
}
