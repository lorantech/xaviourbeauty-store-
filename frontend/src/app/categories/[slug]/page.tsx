import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import CategoryShell from "./CategoryShell";
import CategoryProductGrid from "./CategoryProductGrid";
import { SITE_NAME } from "@/lib/seo";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "https://xaviourbeauty-store.vercel.app/api").replace(/\/+$/, "");

type Category = { _id: string; name: string; slug: string; description?: string };
type Product = { _id: string; [key: string]: any };

async function getCategory(slug: string): Promise<Category | null> {
  try {
    const res = await fetch(`${API_BASE}/categories`, { next: { revalidate: 3600 } });
    if (!res.ok) return null;
    const data = await res.json();
    const categories: Category[] = Array.isArray(data?.categories) ? data.categories : [];
    return categories.find((c) => c.slug === slug) || null;
  } catch {
    return null;
  }
}

async function getProducts(slug: string): Promise<Product[]> {
  try {
    const res = await fetch(`${API_BASE}/products?category=${encodeURIComponent(slug)}&limit=40&status=published`, { next: { revalidate: 3600 } });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.items) ? data.items : [];
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategory(slug);
  if (!category) {
    return {
      title: "Category Not Found",
      robots: { index: false, follow: false },
    };
  }
  const title = `${category.name} | Shop Category`;
  const description = category.description?.trim() || `Shop ${category.name} at ${SITE_NAME}. Browse professional beauty and salon equipment in this category.`;
  const canonical = `/categories/${category.slug}`;
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { title: `${title} | ${SITE_NAME}`, description, url: canonical, type: "website" },
    twitter: { card: "summary_large_image", title: `${title} | ${SITE_NAME}`, description },
  };
}

async function CategoryContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const category = await getCategory(slug);
  if (!category) notFound();
  const products = await getProducts(slug);

  return (
    <CategoryShell>
      <main className="max-w-7xl mx-auto px-4 py-8 flex-1">
        <h1 className="text-2xl font-bold mb-2">{category.name}</h1>
        <p className="text-zinc-600 mb-6">{category.description?.trim() || `Browse professional ${category.name.toLowerCase()} available at Xaviour Beauty Store.`}</p>
        {products.length === 0 ? (
          <p className="text-zinc-500">No products found in this category.</p>
        ) : (
          <CategoryProductGrid products={products} />
        )}
      </main>
    </CategoryShell>
  );
}

export default function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<div className="p-8">Loading...</div>}>
      <CategoryContent params={params} />
    </Suspense>
  );
}