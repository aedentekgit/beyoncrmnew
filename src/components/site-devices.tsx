import clsx from "clsx";
import { BatteryFull, Bell, Building2, CalendarDays, ChartColumn, Ellipsis, House, LayoutDashboard, Lock, Receipt, ShoppingCart, Signal } from "lucide-react";

/* A finished CRM on a laptop and a phone, laid out like the real dashboard a team opens, with example records. */
const MENU = [[LayoutDashboard, "Dashboard"], [Building2, "Contractors"], [Receipt, "Quotes"], [ShoppingCart, "Orders"], [CalendarDays, "Calendar"], [ChartColumn, "Reports"]] as const;
const TABS = [[House, "Home"], [Building2, "Contractors"], [Receipt, "Quotes"], [ShoppingCart, "Orders"], [Ellipsis, "More"]] as const;
const COUNTS = [[Building2, "Contractors", 24, "3 new this week"], [Receipt, "Quotes", 8, "5 new this week"], [ShoppingCart, "Orders", 15, "4 new this week"]] as const;
const tasks = (india: boolean) => [["Send the quote", "Metro Works", "Today"], ["Plan the delivery", "Silver Line", "Today"], ["Collect payment", "Green Leaf", india ? "29 Dec" : "Dec 29"]];
const stages = (india: boolean): [string, number, string, number][] => [["Draft", 2, india ? "₹1,57,000" : "$15,700", 67], ["Sent", 3, india ? "₹3,72,500" : "$37,250", 100], ["Accepted", 2, india ? "₹5,17,000" : "$51,700", 67], ["Rejected", 1, india ? "₹48,000" : "$4,800", 33]];
const LATEST = [[Receipt, "Quote #108", "Sunrise Foods", "2 min"], [ShoppingCart, "Order #215", "Silver Line", "1 hour"], [Building2, "Coastal Homes", "Contractor", "3 hours"], [Receipt, "Quote #106", "Green Leaf", "5 hours"], [ShoppingCart, "Order #214", "Acme Traders", "Yesterday"]] as const;

const mark = "shrink-0 bg-home text-white font-medium grid place-items-center";
const card = "rounded-[18px] bg-white";

/**
 * Both devices are drawn once, at one size, and the whole scene is scaled to the screen, so they keep their real
 * proportions to each other: a 16:10 laptop and a modern phone standing in front of it. On phones the phone stands alone.
 */
export function SiteDevices({ india }: { india: boolean }) {
  return (
    <div role="img" aria-label="Example of a finished CRM on a laptop and a phone: a building materials company's dashboard with contractors, quotes, orders and today's tasks"
      className="relative mx-auto md:w-[1200px] md:[zoom:.6] min-[56.25rem]:[zoom:.71] lg:[zoom:.81] xl:[zoom:1]">
      <Laptop india={india} />
      <Phone india={india} />
    </div>
  );
}

function Laptop({ india }: { india: boolean }) {
  return (
    <div className="max-md:hidden relative w-[1040px]">
      <span className="absolute inset-x-6 -bottom-7 h-10 rounded-[50%] bg-[rgba(19,29,79,.38)] blur-[22px]" />
      {/* Lid: an aluminium edge, a thin black border and the camera. */}
      <div className="relative mx-auto w-[956px] rounded-t-[27px] bg-[linear-gradient(180deg,#d9dde6,#9aa2b3)] p-[2px] pb-0">
        <div className="relative rounded-t-[25px] bg-[#090b11] px-[11px] pt-[17px] pb-[13px] shadow-[inset_0_0_0_1px_rgba(255,255,255,.09)]">
          <span className="absolute inset-x-0 top-[6px] mx-auto size-[6px] rounded-full bg-[radial-gradient(circle_at_35%_35%,#4d62b8,#151a2c_65%)] ring-1 ring-[#20263a]" />
          <div className="aspect-[16/10] overflow-hidden rounded-[7px] bg-[#edf1ff]"><div className="h-full [zoom:.8] flex flex-col"><Browser /><Dashboard india={india} /></div></div>
        </div>
      </div>
      {/* Hinge, then the front edge of the keyboard half with its finger notch. */}
      <div className="mx-auto h-[5px] w-[944px] bg-[linear-gradient(180deg,#1a1d27,#5a6172)]" />
      <div className="relative h-[17px] rounded-t-[3px] rounded-b-[16px] bg-[linear-gradient(180deg,#fbfcfe_0%,#dfe3eb_22%,#c6ccd8_60%,#8e97a9_92%,#737c90_100%)]">
        <span className="absolute inset-y-0 left-0 w-10 rounded-bl-[16px] bg-[linear-gradient(90deg,rgba(80,90,115,.45),transparent)]" /><span className="absolute inset-y-0 right-0 w-10 rounded-br-[16px] bg-[linear-gradient(270deg,rgba(80,90,115,.45),transparent)]" />
        <span className="absolute inset-x-0 top-0 mx-auto h-[8px] w-[142px] rounded-b-[9px] bg-[linear-gradient(90deg,#8f98aa,#c9cfda_14%,#d6dbe4_86%,#8f98aa)] shadow-[inset_0_1px_2px_rgba(50,60,85,.35)]" />
      </div>
    </div>
  );
}

function Browser() {
  return (
    <div className="relative shrink-0 h-[46px] px-5 flex items-center gap-2 bg-white border-b border-[#dfe5f7]">
      {["#ff5f57", "#febc2e", "#28c840"].map((c) => <span key={c} className="size-[13px] rounded-full" style={{ background: c }} />)}
      <span className="absolute left-1/2 -translate-x-1/2 h-[29px] w-[380px] rounded-[9px] bg-[#f0f3fc] text-[14px] text-ink-2 flex items-center justify-center gap-2"><Lock className="size-[13px] text-[#0a7a5a]" /> building-materials.beyoncrm.app</span>
    </div>
  );
}

function Dashboard({ india }: { india: boolean }) {
  return (
    <div className="flex-1 min-h-0 p-3.5 pr-[62px] grid grid-cols-[214px_minmax(0,1fr)] gap-5">
      <div className={clsx(card, "px-3 pt-4 flex flex-col")}>
        <div className="flex items-center gap-[11px] px-1.5 pb-4 text-[15px] leading-[1.2] font-medium"><span className={clsx(mark, "size-9 rounded-[11px]")}>B</span> Building Materials CRM</div>
        {MENU.map(([I, t]) => <div key={t} className={clsx("h-[42px] px-[13px] rounded-[12px] flex items-center gap-[11px] text-[15px]", t === "Dashboard" ? "bg-home text-white font-medium" : "text-ink-2", t === "Calendar" && "mt-3")}><I className="size-[18px]" /> {t}</div>)}
        <div className="mt-auto -mx-3 px-[18px] py-3 border-t border-[#e3e9fb] flex items-center gap-2.5 leading-tight"><span className="size-9 rounded-full bg-[#e4e9ff] grid place-items-center text-[14px] font-medium">J</span><span><span className="block text-[14.5px] font-medium">John Carter</span><span className="block text-[13px] text-muted">Owner</span></span></div>
      </div>
      <div className="min-w-0 pt-1 flex flex-col">
        <div className="flex items-end justify-between gap-4 px-1"><div><div className="text-[30px] leading-[1.15] font-medium tracking-[-0.04em]">Hello, John</div><div className="mt-0.5 text-[15px] text-muted">2 tasks need you today.</div></div><span className="h-10 px-[18px] rounded-full bg-home text-white text-[15px] font-medium flex items-center whitespace-nowrap">New quote</span></div>
        <div className={clsx(card, "mt-3.5 px-2 py-3.5 grid grid-cols-3")}>
          {COUNTS.map(([I, t, n, sub]) => <div key={t} className="min-w-0 px-3.5"><div className="flex items-center gap-2 text-[14.5px] text-muted"><I className="size-4 shrink-0 text-home-link" /> {t}</div><div className="text-[29px] leading-[1.2] font-medium tracking-[-0.035em] tabular-nums">{n}</div><div className="text-[14px] text-muted">{sub}</div></div>)}
        </div>
        <div className="mt-3 flex-1 min-h-0 grid grid-cols-[1.25fr_1fr] gap-3">
          <div className="min-w-0 flex flex-col gap-3">
            <div className={clsx(card, "px-5 pt-3.5 pb-1.5")}><div className="text-[16.5px] font-medium">My tasks</div><Tasks india={india} /></div>
            <div className={clsx(card, "flex-1 px-5 pt-3.5 pb-3 flex flex-col")}><div className="text-[16.5px] font-medium">Quotes by stage</div>
              <div className="flex-1 flex flex-col justify-evenly">{stages(india).map(([t, n, v, w]) => <div key={t} className="flex items-center gap-3 text-[14.5px]"><span className="w-[66px] shrink-0">{t}</span><span className="flex-1 min-w-0"><span className="block h-[18px] rounded-[6px] bg-home" style={{ width: `${w}%` }} /></span><span className="shrink-0 w-[100px] text-right tabular-nums text-muted"><span className="text-ink font-medium">{n}</span>, {v}</span></div>)}</div>
            </div>
          </div>
          <div className={clsx(card, "min-w-0 px-5 pt-3.5 pb-2 flex flex-col")}><div className="text-[16.5px] font-medium">Latest changes</div>
            {LATEST.map(([I, t, sub, w], i) => <div key={t} className={clsx("flex-1 flex items-center gap-3", i && "border-t border-[#e3e9fb]")}><span className="size-9 shrink-0 rounded-[12px] bg-[#e4e9ff] text-home-link grid place-items-center"><I className="size-4" /></span><span className="min-w-0 flex-1 leading-snug"><span className="block text-[15px] font-medium truncate">{t}</span><span className="block text-[14px] text-muted truncate">{sub}</span></span><span className="shrink-0 text-[13.5px] text-muted">{w}</span></div>)}
          </div>
        </div>
      </div>
    </div>
  );
}

function Tasks({ india, rows = 3 }: { india: boolean; rows?: number }) {
  return <>{tasks(india).slice(0, rows).map(([t, who, when], i) => <div key={t} className={clsx("flex items-start gap-3 py-2.5 leading-snug", i && "border-t border-[#e3e9fb]")}><span className="min-w-0 flex-1"><span className="block text-[14.5px] font-medium truncate">{t}</span><span className="block text-[13.5px] text-muted truncate">{who}</span></span><span className="shrink-0 text-[13.5px] text-muted">{when}</span></div>)}</>;
}

/** A metal frame with its buttons, a thin black border, and a screen where everything fits to the last line. */
function Phone({ india }: { india: boolean }) {
  const key = "absolute w-[4px] bg-[linear-gradient(90deg,#8d94a4,#3a3f4c)]";
  return (
    <div className="max-md:mx-auto relative md:absolute md:right-0 md:-bottom-4 md:[zoom:.84] w-[296px] h-[616px]">
      <span className="absolute inset-x-5 -bottom-5 h-9 rounded-[50%] bg-[rgba(19,29,79,.45)] blur-[20px]" />
      <span className={clsx(key, "-left-[3px] top-[106px] h-[27px] rounded-l-[3px]")} /><span className={clsx(key, "-left-[3px] top-[156px] h-[50px] rounded-l-[3px]")} /><span className={clsx(key, "-left-[3px] top-[218px] h-[50px] rounded-l-[3px]")} /><span className={clsx(key, "-right-[3px] top-[172px] h-[80px] rounded-r-[3px] rotate-180")} />
      <div className="relative h-full rounded-[54px] bg-[linear-gradient(135deg,#c3c8d3_0%,#6b7282_16%,#353a47_42%,#4b5160_62%,#8a91a1_84%,#cfd3dc_100%)] p-[3px] shadow-[0_34px_60px_-24px_rgba(12,18,56,.6),0_10px_22px_-12px_rgba(12,18,56,.45)]">
        <div className="h-full rounded-[51px] bg-[#07080d] p-[8px] shadow-[inset_0_0_0_1.5px_#1d212c]">
          <div className="h-full overflow-hidden rounded-[43px] bg-[#edf1ff] flex flex-col">
            <div className="relative shrink-0 h-[44px] px-[26px] pt-1.5 flex items-center justify-between text-[14px] font-medium">9:41<span className="absolute left-1/2 top-[10px] h-[25px] w-[84px] -translate-x-1/2 rounded-full bg-[#07080d]"><span className="absolute right-[8px] top-[8px] size-[9px] rounded-full bg-[radial-gradient(circle_at_35%_35%,#33427f,#0d101c_65%)]" /></span><span className="flex items-center gap-1"><Signal className="size-[15px]" /><BatteryFull className="size-[19px]" /></span></div>
            <div className="flex-1 min-h-0 px-3 pt-1.5 space-y-2.5">
              <div className="flex items-center gap-2.5 px-0.5"><span className={clsx(mark, "size-9 rounded-[12px]")}>B</span><span className="min-w-0 flex-1 text-[14px] leading-[1.2] font-medium whitespace-nowrap tracking-[-0.01em]">Building Materials CRM</span><span className="relative size-9 shrink-0 rounded-full bg-white grid place-items-center"><Bell className="size-[17px]" /><span className="absolute right-2 top-1.5 size-2 rounded-full bg-[#d23b2e]" /></span></div>
              <div className="px-1 pb-0.5"><div className="text-[26px] leading-[1.15] font-medium tracking-[-0.04em]">Hello, John</div><div className="mt-0.5 text-[14px] text-muted">2 tasks need you today.</div></div>
              <div className={clsx(card, "px-3.5 py-0.5")}>
                {COUNTS.map(([I, t, n, sub], i) => <div key={t} className={clsx("flex items-center gap-3 py-2 leading-snug", i && "border-t border-[#e3e9fb]")}><I className="size-4 shrink-0 self-start mt-[3px] text-home-link" /><span className="min-w-0 flex-1"><span className="block text-[14.5px] font-medium">{t}</span><span className="block text-[13px] text-muted truncate">{sub}</span></span><span className="text-[24px] font-medium tracking-[-0.03em] tabular-nums">{n}</span></div>)}
              </div>
              <div className={clsx(card, "px-3.5 pt-3 pb-0.5")}><div className="text-[15px] font-medium">My tasks</div><Tasks india={india} rows={2} /></div>
            </div>
            <div className="shrink-0 bg-white pt-2 pb-[7px]">
              <div className="grid grid-cols-5 px-1.5 text-center text-[10px] tracking-[-0.02em] text-ink-2">
                {TABS.map(([I, t], i) => <div key={t} className={clsx(!i && "font-medium text-home")}><span className={clsx("mx-auto mb-0.5 h-[27px] w-11 rounded-full grid place-items-center", !i && "bg-[#e4e9ff]")}><I className="size-[17px]" /></span>{t}</div>)}
              </div>
              <span className="mx-auto mt-2 block h-1 w-[96px] rounded-full bg-[#07080d]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
