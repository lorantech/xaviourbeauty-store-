import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  const site = SITE_URL.replace(/\/+$/, "");
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/shop", "/products/", "/categories/", "/ceo-corner", "/testimonials"],
        disallow: ["/admin", "/admin/", "/account", "/account/", "/cart", "/cart/", "/checkout", "/checkout/", "/auth", "/auth/", "/api", "/api/"],
      },
      {
        userAgent: "Googlebot",
        allow: ["/", "/shop", "/products/", "/categories/", "/ceo-corner", "/testimonials"],
        disallow: ["/admin", "/admin/", "/account", "/account/", "/cart", "/cart/", "/checkout", "/checkout/", "/auth", "/auth/", "/api", "/api/"],
      },
    ],
    sitemap: `${site}/sitemap.xml`,
    host: site,
  };
}