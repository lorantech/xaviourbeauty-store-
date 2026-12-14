export const SITE_URL = "https://www.xaviourbeautystore.com.ng";
export const SITE_NAME = "Xaviour Beauty Store";
export const SITE_DESCRIPTION =
  "Shop professional beauty, skincare, spa, and salon equipment in Nigeria. Discover quality machines, furniture, and accessories for beauty professionals.";
export const SITE_OG_IMAGE = "/xaviour-logo.jpg";

export function absoluteUrl(path = "/"): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return new URL(normalized, SITE_URL).toString();
}
