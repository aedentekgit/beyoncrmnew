"use client";
import { useId, useState, type ReactNode } from "react";
import clsx from "clsx";
import { ChevronDown } from "lucide-react";

/** What a plan includes. Always listed on bigger screens; on phones it opens with a tap, so all prices fit close together. */
export function PlanFeatures({ name, dark, children }: { name: string; dark?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false), id = useId();
  return (
    <>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={id} className={clsx("sm:hidden col-span-2 mt-1.5 -mb-2 h-12 flex items-center justify-center gap-2 text-[15.5px] cursor-pointer", dark ? "text-[#d5dcf7]" : "text-home-link")}>
        What&rsquo;s included<span className="sr-only"> in {name}</span> <ChevronDown aria-hidden className={clsx("size-[18px] transition-transform", open && "rotate-180")} />
      </button>
      <div id={id} className={clsx("sm:contents max-sm:col-span-2 max-sm:grid max-sm:transition-[grid-template-rows,visibility] max-sm:duration-300 max-sm:ease-out", open ? "max-sm:grid-rows-[1fr]" : "max-sm:grid-rows-[0fr] max-sm:invisible")}>
        <ul className="mt-6 max-sm:mt-0 max-sm:min-h-0 max-sm:overflow-hidden max-sm:[&>:first-child]:pt-3 max-sm:[&>:last-child]:pb-1 space-y-2.5 text-[16px]">{children}</ul>
      </div>
    </>
  );
}
