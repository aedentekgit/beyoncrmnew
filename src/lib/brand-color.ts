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

/** Black, white and grey have no tint to give: mixed with white they turn into a flat, dirty grey. */
const neutral = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return Math.max(...c) - Math.min(...c) < 24;
};
const valid = (hex: string) => (/^#[0-9a-f]{6}$/i.test(hex) ? hex : "#3355ff");
const pageTint = (hex: string) => (neutral(hex) ? "#eff2f8" : `color-mix(in srgb,${hex} 9%,#fff)`);

/** The same tint for the page's own scroll bar, which belongs to <html> and can't see the variables below it. */
export function crmPageCss(color: string): string {
  const c = valid(color);
  return `html:root{--sb:color-mix(in srgb,${c} 32%,#fff);--sb-hover:color-mix(in srgb,${c} 60%,#fff);--sb-page:${pageTint(c)};background:${pageTint(c)}}`;
}

/** The CSS variables behind the .crm look: a whole CRM tinted with its owner's one colour. Colourless brands get cool, clean tints instead. */
export const crmTheme = (color: string) => ({
  "--crm": color, "--crm-ink": inkOn(color),
  ...(neutral(valid(color)) && { "--crm-page": pageTint(valid(color)), "--color-brand-soft": "#e3e8f4", "--color-line": "#e6eaf3", "--color-line-strong": "#ccd4e4", "--color-paper": "#f3f5fa", "--sb": "#c5cede", "--sb-hover": "#98a4bd" }),
}) as CSSProperties;
