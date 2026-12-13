import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

type ProductForSitemap = {
  slug?: string;
  updatedAt?: string;
  createdAt?: string;
  status?: string;
  isDeleted?: boolean;
};
type CategoryForSitemap = { slug?: string; updatedAt?: string; createdAt?: string; isActive?: boolean };

const configuredApiUrl = process.env.NEXT_PUBLIC_API_URL || "https://xaviourbeauty-store.vercel.app";
const normalizedApiUrl = configuredApiUrl.replace(/\/+$/, "");
const API_BASE = /\/api$/i.test(normalizedApiUrl) ? normalizedApiUrl : `${normalizedApiUrl}/api`;
const SITE = SITE_URL.replace(/\/+$/, "");

function toLastModified(value: string | undefined, fallback: Date): Date {
  if (!value) return fallback;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : date;
}

async function getCategories(): Promise<CategoryForSitemap[]> {
  try {
    const res = await fetch(`${API_BASE}/categories`, { next: { revalidate: 3600 } });
    if (!res.ok) {
      console.error("[sitemap] categories fetch failed", { status: res.status, url: `${API_BASE}/categories` });
      return [];
    }
    const data = await res.json();
    return Array.isArray(data?.categories) ? data.categories : [];
  } catch (error) {
    console.error("[sitemap] categories fetch error", error);
    return [];
  }
}

async function getProducts(): Promise<ProductForSitemap[]> {
  const products: ProductForSitemap[] = [];
  const limit = 100;
  let page = 1;
  let pages = 1;

  while (page <= pages) {
    const url = `${API_BASE}/products?limit=${limit}&page=${page}&status=published`;
    try {
      const res = await fetch(url, { next: { revalidate: 3600 } });
      if (!res.ok) {
        console.error("[sitemap] products fetch failed", { status: res.status, url, page });
        return products;
      }
      const data = await res.json();
      const items = Array.isArray(data?.items) ? data.items : [];
      products.push(...items);
      const totalPages = Number(data?.pages);
      pages = Number.isFinite(totalPages) && totalPages > 0 ? totalPages : page;
      if (items.length < limit) break;
      page += 1;
      if (page > 200) break;
    } catch (error) {
      console.error("[sitemap] products fetch error", { error, url, page });
      return products;
    }
  }

  return products;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticLastModified = new Date("2026-01-01T00:00:00.000Z");
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${SITE}/`, lastModified: staticLastModified, changeFrequency: "daily", priority: 1 },
    { url: `${SITE}/shop`, lastModified: staticLastModified, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE}/ceo-corner`, lastModified: staticLastModified, changeFrequency: "weekly", priority: 0.6 },
    { url: `${SITE}/testimonials`, lastModified: staticLastModified, changeFrequency: "weekly", priority: 0.6 },
  ];

  const [categories, products] = await Promise.all([getCategories(), getProducts()]);

  const categoryRoutes: MetadataRoute.Sitemap = categories
    .filter((c): c is { slug: string; updatedAt?: string; createdAt?: string } => typeof c.slug === "string" && c.slug.length > 0 && c.isActive !== false)
    .map((c) => ({
      url: `${SITE}/categories/${encodeURIComponent(c.slug)}`,
      lastModified: toLastModified(c.updatedAt || c.createdAt, staticLastModified),
      changeFrequency: "weekly" as const,
      priority: 0.7,
    }));

  const productRoutes: MetadataRoute.Sitemap = products
    .filter((p): p is Required<Pick<ProductForSitemap, "slug">> & ProductForSitemap =>
      typeof p.slug === "string" && p.slug.length > 0 && p.isDeleted !== true && p.status !== "draft" && p.status !== "archived"
    )
    .map((p) => ({
      url: `${SITE}/products/${encodeURIComponent(p.slug)}`,
      lastModified: toLastModified(p.updatedAt || p.createdAt, staticLastModified),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }));

  const seen = new Set<string>();
  const routes = [...staticRoutes, ...categoryRoutes, ...productRoutes].filter((entry) => {
    const url = entry.url.replace(/\/+$/, "") || `${SITE}/`;
    if (seen.has(url)) return false;
    seen.add(url);
    entry.url = url === SITE ? `${SITE}/` : url;
    return true;
  });

  if (routes.length > 5000) {
    console.error("[sitemap] URL count exceeds 5000; returning first 5000. Consider a sitemap index.", { count: routes.length });
    return routes.slice(0, 5000);
  }

  return routes;
}