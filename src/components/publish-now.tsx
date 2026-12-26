"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2 } from "lucide-react";
import { publish } from "@/app/app/actions";

/** Publishes a finished draft from the dashboard; the card then moves on to its next step. */
export function PublishNow({ crmId, className }: { crmId: string; className: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  return (
    <>
      <button type="button" disabled={pending} className={className} onClick={() => start(async () => { const r = await publish(crmId); if (r?.error) setError(r.error); else router.refresh(); })}>
        {pending ? <><Loader2 className="size-[18px] animate-spin" /> Publishing</> : <>Publish <ArrowRight className="size-[18px]" /></>}
      </button>
      {error && <p role="alert" className="order-last w-full text-[14.5px] text-[#a3261c]">{error}</p>}
    </>
  );
}
