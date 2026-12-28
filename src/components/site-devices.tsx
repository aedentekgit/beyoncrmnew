import deskIn from "@/assets/hero/desk-in.webp";
import deskIntl from "@/assets/hero/desk-intl.webp";
import nightIn from "@/assets/hero/night-in.webp";
import nightIntl from "@/assets/hero/night-intl.webp";
import phoneIn from "@/assets/hero/phone-in.webp";
import phoneIntl from "@/assets/hero/phone-intl.webp";
import roomDesk from "@/assets/hero/room-desk.webp";
import roomNight from "@/assets/hero/room-night.webp";
import roomPhone from "@/assets/hero/room-phone.webp";

const PHONE = "(max-width: 639.98px)";
const room = "absolute max-w-none h-auto w-[510%] left-[-275%] top-[-187.5%]";
const close = "relative block w-full h-auto";
const alt = "Example of a finished CRM on a laptop and a phone: a building materials company's dashboard with contractors, quotes, orders and today's tasks";

/**
 * A finished CRM on a laptop and a phone, in a room with window light. Two pictures of the same scene: a sharp
 * close-up, and the whole room behind it, sized from the close-up so they match at every width. The room reaches
 * far past this box to fill its section, which clips it. Phones get a scene of their own; amounts are in rupees or dollars.
 */
export function SiteDevices({ india }: { india: boolean }) {
  const desk = india ? deskIn : deskIntl, phone = india ? phoneIn : phoneIntl;
  return (
    <div className="relative select-none">
      <picture>
        <source media={PHONE} srcSet={roomPhone.src} width={roomPhone.width} height={roomPhone.height} />
        <img src={roomDesk.src} width={roomDesk.width} height={roomDesk.height} alt="" fetchPriority="high" decoding="async" draggable={false} className={`${room} max-sm:w-full max-sm:left-0 max-sm:top-[-165%]`} />
      </picture>
      <picture>
        <source media={PHONE} srcSet={phone.src} width={phone.width} height={phone.height} />
        <img src={desk.src} width={desk.width} height={desk.height} fetchPriority="high" decoding="async" draggable={false} className={close} alt={alt} />
      </picture>
    </div>
  );
}

/** The same stands in a deep blue room, for the end of the page. */
export function SiteDevicesNight({ india }: { india: boolean }) {
  const desk = india ? nightIn : nightIntl;
  return (
    <div aria-hidden className="relative select-none">
      <img src={roomNight.src} width={roomNight.width} height={roomNight.height} alt="" loading="lazy" decoding="async" draggable={false} className={room} />
      <img src={desk.src} width={desk.width} height={desk.height} alt="" loading="lazy" decoding="async" draggable={false} className={close} />
    </div>
  );
}
