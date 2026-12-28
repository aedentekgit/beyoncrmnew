import deskIn from "@/assets/hero/desk-in.webp";
import deskIntl from "@/assets/hero/desk-intl.webp";
import phoneIn from "@/assets/hero/phone-in.webp";
import phoneIntl from "@/assets/hero/phone-intl.webp";

/**
 * A finished CRM on a laptop and a phone, photographed on display stands. The background is see-through, so the
 * banner's colour shows behind it. Phones get their own, closer picture; amounts are in rupees or dollars.
 */
export function SiteDevices({ india, className }: { india: boolean; className?: string }) {
  const desk = india ? deskIn : deskIntl, phone = india ? phoneIn : phoneIntl;
  return (
    <picture>
      <source media="(max-width: 639.98px)" srcSet={phone.src} width={phone.width} height={phone.height} />
      <img src={desk.src} width={desk.width} height={desk.height} fetchPriority="high" decoding="async" draggable={false} className={className}
        alt="Example of a finished CRM on a laptop and a phone: a building materials company's dashboard with contractors, quotes, orders and today's tasks" />
    </picture>
  );
}
