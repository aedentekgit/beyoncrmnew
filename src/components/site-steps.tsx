import type { ReactNode } from "react";
import clsx from "clsx";
import { Building2, CalendarDays, Check, Lock, Receipt, ShoppingCart, Wallet } from "lucide-react";
import appIn from "@/assets/site/app-in.webp";
import appIntl from "@/assets/site/app-intl.webp";
import appPhone from "@/assets/site/app-phone.webp";
import sun from "@/assets/site/sun.webp";

const LISTS = [[Building2, "Contractors", "bg-[#dfe6ff] text-[#2339a7]"], [Receipt, "Quotes", "bg-[#e8defe] text-[#5327b8]"], [ShoppingCart, "Orders", "bg-[#d5f3e6] text-[#0a5c40]"], [Wallet, "Payments", "bg-[#ffeccb] text-[#7a4b00]"]] as const;
const FIELDS = [[Building2, "Contractor", "Linked record"], [Lock, "Phone", "Encrypted"], [CalendarDays, "Delivery date", "Just added"], [Wallet, "Amount", "Money"]] as const;

/** One building materials company, from its description to its finished CRM. */
export function SiteSteps({ india }: { india: boolean }) {
  const app = india ? appIn : appIntl;
  return (
    <ol className="mt-9 lg:mt-11 grid gap-11 md:gap-5 lg:gap-7">
      <Step title="Describe it" body="Say what you sell and how your team works, or start from a template." panel="bg-[#b4c5fd]">
        <img src={sun.src} width={sun.width} height={sun.height} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
        <div className="relative w-full md:w-[82%] lg:w-[75%] rounded-[22px] lg:rounded-[30px] bg-white p-4 lg:p-[30px] md:mr-auto shadow-[0_40px_70px_-36px_rgba(19,29,79,.6)]">
          <p className="px-1 lg:px-0 text-[18px] lg:text-[21px] leading-[1.4] tracking-[-0.02em]">We sell building materials to contractors. We send quotes, take orders and chase payments.</p>
          <div className="mt-4 lg:mt-[22px] grid grid-cols-[1.14fr_1fr] lg:grid-cols-2 gap-2 max-[23.4rem]:gap-1.5 lg:gap-2.5">{LISTS.map(([I, t, tone]) => <div key={t} className="min-w-0 rounded-[13px] lg:rounded-[16px] bg-[#f3f6ff] p-[7px] xl:p-[9px] flex items-center gap-2 xl:gap-3 text-[14.5px] xl:text-[17px] max-[23.4rem]:gap-[5px] max-[23.4rem]:p-1.5 max-[23.4rem]:text-[12px] font-medium"><span className={clsx("size-8 xl:size-[38px] shrink-0 rounded-[10px] xl:rounded-[13px] grid place-items-center max-[23.4rem]:size-6", tone)}><I className="size-[17px] max-[23.4rem]:size-[14px]" /></span>{t}</div>)}</div>
        </div>
      </Step>
      <Step flip title="Shape it" body="Add a field, a stage or a list by asking. Or change it by hand." panel="bg-[linear-gradient(150deg,#c8f0e0,#e9f9f3)]">
        <div className="relative w-full md:w-[84%] lg:w-[76%] mx-auto">
          <p className="ml-auto w-fit rounded-[22px] rounded-br-[6px] bg-[#2f4fe0] px-[18px] lg:px-5 py-[11px] lg:py-[13px] text-[16px] lg:text-[17px] max-[23.4rem]:text-[15px] text-white">Add a delivery date to Orders</p>
          <div className="mt-4 rounded-[22px] bg-white px-4 lg:px-5 py-2 shadow-[0_30px_60px_-40px_rgba(35,57,167,.8)]">{FIELDS.map(([I, t, kind], i) => <div key={t} className={clsx("flex items-center gap-3 py-3 lg:py-[13px] text-[16px] lg:text-[16.5px]", i === 2 ? "-mx-2.5 px-2.5 rounded-[12px] bg-[#e9eeff]" : i === 1 && "border-t border-[#e3e9fb]")}><I className="size-[19px] shrink-0 text-home-link" /><span className="flex-1 font-medium whitespace-nowrap">{t}</span><span className="text-[14.5px] lg:text-[15px] text-muted whitespace-nowrap max-[22.5rem]:text-[13px]">{kind}</span></div>)}</div>
        </div>
      </Step>
      <Step title="Publish it" body="Your team signs in at your own web address. Undo a publish any time." panel="bg-[linear-gradient(150deg,#3b5cf2,#1b36c0)] max-md:!pb-0">
        <img src={app.src} width={app.width} height={app.height} alt="" loading="lazy" decoding="async" className="max-md:hidden absolute max-w-none w-[122%] h-auto left-[8%] top-[12.5%] rounded-[14px] lg:rounded-[20px] shadow-[0_40px_80px_-30px_rgba(5,10,50,.8)]" />
        <div className="md:hidden mx-auto w-[248px] h-[396px] rounded-t-[46px] bg-[#07080d] p-2 pb-0 overflow-hidden shadow-[0_0_0_2px_#8d96ad,0_40px_60px_-20px_rgba(5,10,50,.8)]"><img src={appPhone.src} width={appPhone.width} height={appPhone.height} alt="" loading="lazy" decoding="async" className="block w-full h-auto rounded-t-[38px]" /></div>
        <p className="absolute bottom-6 md:bottom-[10%] left-1/2 max-md:-translate-x-1/2 md:left-[4%] h-12 lg:h-[54px] px-5 lg:px-6 rounded-full bg-white text-[16px] lg:text-[18px] text-[#0a5c40] inline-flex items-center gap-2.5 whitespace-nowrap shadow-[0_20px_40px_-16px_rgba(5,10,50,.7)]"><Check strokeWidth={2.4} className="size-[18px]" /> Live for 6 people</p>
      </Step>
    </ol>
  );
}

function Step({ title, body, panel, flip, children }: { title: string; body: string; panel: string; flip?: boolean; children: ReactNode }) {
  return (
    <li className={clsx("reveal grid items-center gap-x-9 lg:gap-x-16", flip ? "md:grid-cols-[minmax(0,1fr)_250px] lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_400px]" : "md:grid-cols-[250px_minmax(0,1fr)] lg:grid-cols-[340px_minmax(0,1fr)] xl:grid-cols-[400px_minmax(0,1fr)]")}>
      <div className={clsx(flip && "md:order-2")}>
        <h3 className="text-[28px] md:text-[34px] lg:text-[48px] leading-[1.12] tracking-[-0.048em]">{title}</h3>
        <p className="mt-1.5 lg:mt-3 text-[17px] md:text-[18px] lg:text-[21px] leading-[1.45] text-ink-2 text-pretty">{body}</p>
      </div>
      <div aria-hidden className={clsx("relative overflow-hidden max-md:mt-[18px] rounded-[28px] lg:rounded-[40px] px-4 py-[26px] md:px-9 lg:px-[34px] md:py-0 md:h-[360px] lg:h-[430px] md:flex md:items-center", panel)}>{children}</div>
    </li>
  );
}
