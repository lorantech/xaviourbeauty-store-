import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";
import CategoryShell from "./CategoryShell";
import CategoryProductGrid from "./CategoryProductGrid";
import { SITE_NAME, SITE_URL } from "@/lib/seo";

const configuredApiUrl = process.env.NEXT_PUBLIC_API_URL || "https://xaviourbeauty-store.vercel.app";
const normalizedApiUrl = configuredApiUrl.replace(/\/+$/, "");
const API_BASE = /\/api$/i.test(normalizedApiUrl) ? normalizedApiUrl : `${normalizedApiUrl}/api`;

type Category = { _id: string; name: string; slug: string; description?: string };
type Product = { _id: string; name?: string; slug?: string; price?: number; originalPrice?: number; images?: string[]; stockQuantity?: number; [key: string]: any };

async function getCategory(slug: string): Promise<Category | null | "error"> {
  try {
    const res = await fetch(`${API_BASE}/categories`, { next: { revalidate: 3600 } });
    if (!res.ok) {
      console.error("[category-page] categories fetch failed", { status: res.status, slug });
      return "error";
    }
    const data = await res.json();
    const categories: Category[] = Array.isArray(data?.categories) ? data.categories : [];
    const normalized = slug.trim().toLowerCase();
    return categories.find((c) => String(c.slug || "").toLowerCase() === normalized) || null;
  } catch (error) {
    console.error("[category-page] categories fetch error", { slug, error });
    return "error";
  }
}

async function getProducts(slug: string): Promise<{ items: Product[]; total: number; error?: boolean }> {
  try {
    const res = await fetch(`${API_BASE}/products?category=${encodeURIComponent(slug)}&limit=40&status=published`, { next: { revalidate: 300 } });
    if (!res.ok) {
      console.error("[category-page] products fetch failed", { status: res.status, slug });
      return { items: [], total: 0, error: true };
    }
    const data = await res.json();
    const items = Array.isArray(data?.items) ? data.items : [];
    const total = typeof data?.total === "number" ? data.total : items.length;
    return { items, total };
  } catch (error) {
    console.error("[category-page] products fetch error", { slug, error });
    return { items: [], total: 0, error: true };
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategory(slug);
  if (!category || category === "error") {
    if (category === null) {
      return {
        title: "Category Not Found",
        robots: { index: false, follow: false },
      };
    }
    return {
      title: "Category | Xaviour Beauty Store",
      description: "Browse category products at Xaviour Beauty Store.",
      alternates: { canonical: new URL(`/categories/${encodeURIComponent(slug)}`, SITE_URL).toString() },
      robots: { index: false, follow: true },
    };
  }
  const title = `${category.name} | Shop Category`;
  const description = category.description?.trim() || `Shop ${category.name} at ${SITE_NAME}. Browse professional beauty and salon equipment in this category.`;
  const canonical = `/categories/${encodeURIComponent(category.slug)}`;
  const canonicalUrl = new URL(canonical, SITE_URL).toString();
  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: { title: `${title} | ${SITE_NAME}`, description, url: canonicalUrl, type: "website" },
    twitter: { card: "summary_large_image", title: `${title} | ${SITE_NAME}`, description },
  };
}

async function CategoryContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const category = await getCategory(slug);
  if (category === null) notFound();
  const products = category === "error" ? { items: [] as Product[], total: 0, error: true } : await getProducts(slug);
  const categoryName = category === "error" ? slug.replace(/-/g, " ").replace(/\b\w/g, (m) => m.toUpperCase()) : category.name;
  const categoryDescription = category === "error" ? "Browse products in this category." : (category.description?.trim() || `Browse professional ${category.name.toLowerCase()} available at Xaviour Beauty Store.`);

  return (
    <CategoryShell>
      <main className="max-w-7xl mx-auto px-4 py-8 flex-1">
        <nav aria-label="Breadcrumb" className="text-sm text-zinc-500 mb-4 flex items-center gap-2 flex-wrap">
          <Link href="/" className="hover:text-brand">Home</Link>
          <span aria-hidden="true">/</span>
          <Link href="/shop" className="hover:text-brand">Shop</Link>
          <span aria-hidden="true">/</span>
          <span className="text-zinc-800">{categoryName}</span>
        </nav>

        <div className="mb-6">
          <h1 className="text-2xl md:text-3xl font-bold mb-2">{categoryName}</h1>
          <p className="text-zinc-600">{categoryDescription}</p>
          {!products.error && <p className="text-sm text-zinc-500 mt-2">{products.total} {products.total === 1 ? "product" : "products"}</p>}
        </div>

        {products.error ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-amber-900">
            <p className="font-medium">We couldn&apos;t load this category right now.</p>
            <p className="text-sm mt-1">Please refresh the page or browse all products in the shop.</p>
            <Link href="/shop" className="inline-block mt-4 text-sm font-medium text-brand hover:underline">Browse all products</Link>
          </div>
        ) : products.items.length === 0 ? (
          <div className="rounded-xl border border-border bg-muted/30 p-10 text-center">
            <p className="text-lg font-medium text-zinc-800">No products in this category yet.</p>
            <p className="text-zinc-500 mt-2">Please check back soon or explore other products in our store.</p>
            <Link href="/shop" className="inline-block mt-4 bg-brand text-white px-5 py-2.5 rounded-full text-sm font-medium hover:bg-brand-dark transition">Shop all products</Link>
          </div>
        ) : (
          <CategoryProductGrid products={products.items} />
        )}
      </main>
    </CategoryShell>
  );
}

export default function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={
      <CategoryShell>
        <main className="max-w-7xl mx-auto px-4 py-8 flex-1 animate-pulse">
          <div className="h-4 w-40 bg-zinc-200 rounded mb-4" />
          <div className="h-8 w-72 bg-zinc-200 rounded mb-3" />
          <div className="h-4 w-full max-w-xl bg-zinc-100 rounded mb-8" />
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {Array.from({ length: 8 }).map((_, i) => <div key={i} className="aspect-square bg-zinc-100 rounded-xl" />)}
          </div>
        </main>
      </CategoryShell>
    }>
      <CategoryContent params={params} />
    </Suspense>
  );
}