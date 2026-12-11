import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

type ProductForSitemap = { slug?: string; updatedAt?: string; createdAt?: string };
type CategoryForSitemap = { slug?: string; updatedAt?: string; createdAt?: string };

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "https://xaviourbeauty-store.vercel.app/api").replace(/\/+$/, "");
const SITE = SITE_URL.replace(/\/+$/, "");

async function getCategories(): Promise<CategoryForSitemap[]> {
  try {
    const res = await fetch(`${API_BASE}/categories`, { next: { revalidate: 3600 } });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.categories) ? data.categories : [];
  } catch {
    return [];
  }
}

async function getProducts(): Promise<ProductForSitemap[]> {
  try {
    const res = await fetch(`${API_BASE}/products?limit=100&status=published`, { next: { revalidate: 3600 } });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.items) ? data.items : [];
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${SITE}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${SITE}/shop`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE}/ceo-corner`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    { url: `${SITE}/testimonials`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
  ];

  const [categories, products] = await Promise.all([getCategories(), getProducts()]);

  const categoryRoutes: MetadataRoute.Sitemap = categories
    .filter((c): c is { slug: string; updatedAt?: string; createdAt?: string } => typeof c.slug === "string" && c.slug.length > 0)
    .map((c) => ({
      url: `${SITE}/categories/${encodeURIComponent(c.slug)}`,
      lastModified: c.updatedAt ? new Date(c.updatedAt) : c.createdAt ? new Date(c.createdAt) : now,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    }));

  const productRoutes: MetadataRoute.Sitemap = products
    .filter((p): p is Required<Pick<ProductForSitemap, "slug">> & ProductForSitemap => typeof p.slug === "string" && p.slug.length > 0)
    .map((p) => ({
      url: `${SITE}/products/${encodeURIComponent(p.slug)}`,
      lastModified: p.updatedAt ? new Date(p.updatedAt) : p.createdAt ? new Date(p.createdAt) : now,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }));

  const seen = new Set<string>();
  return [...staticRoutes, ...categoryRoutes, ...productRoutes].filter((entry) => {
    const url = entry.url.replace(/\/+$/, "") || `${SITE}/`;
    if (seen.has(url)) return false;
    seen.add(url);
    entry.url = url === SITE ? `${SITE}/` : url;
    return true;
  });
}