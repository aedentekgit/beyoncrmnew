import type { CSSProperties } from "react";
import type { CardInfo } from "@/lib/record-card";

export function StageTag({ stage, tone }: { stage: string; tone: string }) {
  return <span className="stage-tag" style={{ "--tone": tone } as CSSProperties}>{stage}</span>;
}

/** The inside of a record's card, the same in the list, on the board and beside an open record. */
export function CardBody({ c, hideStage }: { c: CardInfo; hideStage?: boolean }) {
  const stage = !hideStage && c.stage && c.tone ? <StageTag stage={c.stage} tone={c.tone} /> : null;
  return (
    <>
      <span className="flex items-start gap-3 text-[16.5px] leading-snug font-medium"><span className="min-w-0 flex-1 break-words line-clamp-2">{c.title}</span>{c.value && <span className="shrink-0 tabular-nums">{c.value}</span>}</span>
      {(c.sub || stage) && <span className="mt-1.5 flex items-center gap-3 min-h-7">{c.sub && <span className="min-w-0 flex-1 truncate text-[14.5px] text-muted">{c.sub}</span>}{stage}</span>}
    </>
  );
}
