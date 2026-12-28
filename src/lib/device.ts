/** A browser's own description turned into words: "Chrome on Windows". */
export function device(ua?: string): string {
  if (!ua) return "Unknown device";
  const os = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Mac OS/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "";
  const browser = /Edg(A|iOS)?\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /SamsungBrowser\//.test(ua) ? "Samsung Internet" : /(Chrome|CriOS)\//.test(ua) ? "Chrome" : /(Firefox|FxiOS)\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : /curl|node/i.test(ua) ? "Script" : "Browser";
  return os ? `${browser} on ${os}` : browser;
}

/** A phone or tablet, for the icon beside it. */
export const isHandheld = (ua?: string) => /Android|iPhone|iPad|Mobile/.test(ua ?? "");
