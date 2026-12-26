import { LinkButton } from "@/components/ui";
export default function NotFound() {
  return (
    <div className="day grid place-items-center px-4 text-center">
      <div>
        <div className="text-[88px] leading-none font-medium tracking-[-0.06em] text-home-link">404</div>
        <p className="text-[16px] text-muted mt-3">This page doesn&rsquo;t exist.</p>
        <LinkButton href="/" className="mt-6">Back home</LinkButton>
      </div>
    </div>
  );
}
