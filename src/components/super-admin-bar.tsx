import Link from "next/link";
import clsx from "clsx";
import { ShieldCheck } from "lucide-react";
import { logout } from "@/app/(auth)/actions";

/** Always visible in super admin mode, so nobody forgets they're inside a customer's CRM. */
/** floating: a small pill in the corner, for the full-screen builder. */
export function SuperAdminBar({ crmId, floating }: { crmId?: string; floating?: boolean }) {
  return (
    <div role="status" className={clsx("bg-[#121b38] text-white text-[13px]", floating ? "fixed bottom-3 right-3 z-[60] rounded-full shadow-pop" : "relative z-[30]")}>
      <div className="px-4 py-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
        <span className="inline-flex items-center gap-1.5"><ShieldCheck className="size-4 text-[#9fb0ff]" /> <b className="font-semibold">Super admin mode.</b> <span className={clsx("text-white/75", floating && "hidden")}>You have full access. Every change is logged under your name.</span></span>
        {crmId && <Link href={`/app/crm/${crmId}`} className="underline underline-offset-2 hover:text-white/80">Manage this CRM</Link>}
        <form action={logout}><button className="underline underline-offset-2 hover:text-white/80 cursor-pointer">Exit</button></form>
      </div>
    </div>
  );
}
