/** How to scroll something into view: gliding, or at once for people who ask their device for less motion. */
export const glide = (): ScrollBehavior => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
