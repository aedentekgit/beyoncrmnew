/** Shown the instant you click a link, while the next page renders. Shapes roughly match a page. */
export default function Loading() {
  const bar = "bg-white/70 animate-pulse motion-reduce:animate-none";
  return (
    <div className="delayed-in" role="status" aria-live="polite" aria-label="Loading">
      <div className={`${bar} h-9 w-56 rounded-2xl`} />
      <div className={`${bar} h-4 w-72 mt-3 rounded-lg`} />
      <div className={`${bar} h-11 w-full mt-6 rounded-full`} />
      <div className={`${bar} h-[420px] w-full mt-4 rounded-[24px]`} />
      <span className="sr-only">Loading</span>
    </div>
  );
}
