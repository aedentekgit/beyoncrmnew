import Link from "next/link";
import { Lock, MessageSquareText, Rocket, SlidersHorizontal } from "lucide-react";
import { Logo } from "@/components/ui";
import "@/components/admin-font";

const POINTS = [[MessageSquareText, "Say what your business does, and the AI drafts your CRM"], [SlidersHorizontal, "Change any field, stage or page by asking"], [Rocket, "Publish it, and your team signs in at your own link"]] as const;

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="day grid place-items-center px-4 py-6 sm:py-10">
      <div className="w-full max-w-[440px] lg:max-w-[1040px] rounded-[32px] bg-white p-2.5 grid lg:grid-cols-2">
        <aside className="max-lg:hidden home-blue home-grid rounded-[24px] text-white p-10 flex flex-col min-h-[640px]">
          <Link href="/" className="w-fit rounded-lg"><Logo dark /></Link>
          <p className="mt-auto text-[40px] leading-[1.08] font-medium tracking-[-0.04em] text-balance">A CRM that fits your business, not the other way round.</p>
          <ul className="mt-8 space-y-4 text-[15.5px] text-[#e4eaff]">
            {POINTS.map(([I, t]) => <li key={t} className="flex gap-3.5"><I className="size-5 shrink-0 mt-0.5 text-white" /> {t}</li>)}
          </ul>
        </aside>
        <main id="main" className="flex flex-col justify-center px-5 py-8 sm:px-10 sm:py-12">
          <Link href="/" className="lg:hidden w-fit mb-8 rounded-lg"><Logo /></Link>
          <div className="w-full max-w-[400px] mx-auto">{children}</div>
          <p className="w-full max-w-[400px] mx-auto mt-8 flex items-start gap-2 text-[13.5px] leading-snug text-muted"><Lock className="size-4 shrink-0 mt-px" /> Your password is stored scrambled, so nobody can read it. Not even us.</p>
        </main>
      </div>
    </div>
  );
}
