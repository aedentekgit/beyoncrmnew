"use client";
import { useState } from "react";
import clsx from "clsx";
import { ChevronDown } from "lucide-react";
import agency from "@/assets/site/agency.webp";
import clinic from "@/assets/site/clinic.webp";
import coaching from "@/assets/site/coaching.webp";
import gym from "@/assets/site/gym.webp";
import realEstate from "@/assets/site/real-estate.webp";
import recruiting from "@/assets/site/recruiting.webp";
import restaurant from "@/assets/site/restaurant.webp";
import sales from "@/assets/site/sales.webp";
import shop from "@/assets/site/shop.webp";
import support from "@/assets/site/support.webp";
import travel from "@/assets/site/travel.webp";
import wholesale from "@/assets/site/wholesale.webp";
import { STARTERS } from "./prompt-bar";
import { TRY_EXAMPLE } from "./site-prompt";

const starter = (name: string) => STARTERS.find(([n]) => n === name)![1];
/** Name, picture, colour under it, and the example it writes in the box. The first six are the dashboard's own examples. */
const CARDS = [
  ["Clinic", clinic, "bg-[#fff0f3]", starter("Clinic")],
  ["Real estate", realEstate, "bg-[#eafaf4]", starter("Real estate")],
  ["Coaching", coaching, "bg-[#fff8e6]", starter("Coaching")],
  ["Wholesale", wholesale, "bg-[#edf1ff]", starter("Wholesale")],
  ["Agency", agency, "bg-[#f4f0ff]", starter("Agency")],
  ["B2B sales", sales, "bg-[#e9fafd]", starter("B2B sales")],
  ["Shop", shop, "bg-[#fff3e8]", "A retail shop: customers, products, orders, suppliers and a reminder to reorder when stock runs low."],
  ["Restaurant", restaurant, "bg-[#f4f9e6]", "A restaurant and catering business: regular guests, table bookings, event quotes, orders and payments."],
  ["Gym", gym, "bg-[#fff0ec]", "A gym: new member leads, free trials, memberships, trainers, class bookings and monthly fees."],
  ["Travel", travel, "bg-[#eaf6ff]", "A travel agency: clients, trip requests, itineraries, bookings, invoices and payments."],
  ["Recruiting", recruiting, "bg-[#fdf0fb]", "A recruiting firm: client companies, open jobs, candidates, interviews and offers."],
  ["Support", support, "bg-[#e8faf5]", "A customer support team: tickets by priority, customers, products and the time left to reply."],
] as const;

const tryIt = (example: string) => window.dispatchEvent(new CustomEvent(TRY_EXAMPLE, { detail: example }));

/** One card for each kind of business. A tap goes back up to the box with that example written in it. Phones show six until asked for the rest. */
export function SiteBusinesses() {
  const [all, setAll] = useState(false);
  return (
    <>
      <ul className="mt-6 sm:mt-8 lg:mt-9 grid grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5 sm:gap-3.5">
        {CARDS.map(([name, img, bg, example], i) => (
          <li key={name} className={clsx("reveal", i > 5 && !all && "max-sm:hidden")}>
            <button type="button" onClick={() => tryIt(example)} className={`group block w-full overflow-hidden rounded-[20px] sm:rounded-[26px] text-left cursor-pointer ${bg}`}>
              <span className="block overflow-hidden"><img src={img.src} width={img.width} height={img.height} alt="" loading="lazy" decoding="async" draggable={false} className="block w-full h-auto transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.05]" /></span>
              <span className="block px-3 max-[23.4rem]:px-2.5 sm:px-[18px] pt-2.5 sm:pt-3.5 pb-3 sm:pb-4 text-[14.5px] max-[23.4rem]:text-[12.5px] sm:text-[19px] leading-tight font-medium tracking-[-0.025em] whitespace-nowrap"><span className="sr-only">Try the example: </span>{name}</span>
            </button>
          </li>
        ))}
      </ul>
      {!all && <button type="button" onClick={() => setAll(true)} className="sm:hidden mt-3 h-12 w-full rounded-full bg-[#eef2ff] text-home text-[16px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer">Show 6 more <ChevronDown aria-hidden className="size-[18px]" /></button>}
      <p className="mt-5 sm:mt-7 text-[17px] sm:text-[20px] text-ink-2 max-sm:text-center">Yours isn&rsquo;t here? <button type="button" onClick={() => tryIt("")} className="font-medium text-[#2443d6] underline decoration-[#2443d6]/35 underline-offset-[5px] hover:decoration-[#2443d6] cursor-pointer max-sm:py-2">Describe it in your own words</button></p>
    </>
  );
}
