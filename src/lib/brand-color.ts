import type { CSSProperties } from "react";

/** Relative luminance of a #rrggbb colour (WCAG). */
function luminance(hex: string): number {
  const h = /^#[0-9a-f]{6}$/i.test(hex) ? hex : "#3355ff";
  const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Text that can be read on a customer's brand colour: white, or near-black on light colours like yellow. */
export function inkOn(hex: string): "#ffffff" | "#14182b" {
  const l = luminance(hex);
  return 1.05 / (l + 0.05) >= 4.5 || 1.05 / (l + 0.05) >= (l + 0.05) / 0.0595 ? "#ffffff" : "#14182b";
}

/** The same tint for the page's own scroll bar, which belongs to <html> and can't see the variables below it. */
export function crmPageCss(color: string): string {
  const c = /^#[0-9a-f]{6}$/i.test(color) ? color : "#3355ff";
  return `html:root{--sb:color-mix(in srgb,${c} 32%,#fff);--sb-hover:color-mix(in srgb,${c} 60%,#fff);--sb-page:color-mix(in srgb,${c} 9%,#fff);background:color-mix(in srgb,${c} 9%,#fff)}`;
}

/** The CSS variables behind the .crm look: a whole CRM tinted with its owner's one colour. */
export const crmTheme = (color: string) => ({ "--crm": color, "--crm-ink": inkOn(color) }) as CSSProperties;
