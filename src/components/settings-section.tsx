import type { ReactNode } from "react";

/** A titled card on a Settings page. */
export function Section({ title, description, icon, badge, children }: { title: string; description?: ReactNode; icon?: ReactNode; badge?: ReactNode; children?: ReactNode }) {
  return (
    <section className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-2.5">
        {icon && <span className="text-brand [&>svg]:size-[18px]">{icon}</span>}
        <h2 className="font-semibold text-[17px] tracking-[-0.015em]">{title}</h2>
        {badge}
      </div>
      {description && <p className="text-[14.5px] leading-relaxed text-muted mt-1.5 max-w-3xl">{description}</p>}
      {children && <div className="mt-5">{children}</div>}
    </section>
  );
}
