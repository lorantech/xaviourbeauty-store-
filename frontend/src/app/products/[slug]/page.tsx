import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import ProductDetailClient from "./ProductDetailClient";
import { SITE_NAME, SITE_OG_IMAGE, SITE_URL } from "@/lib/seo";

const configuredApiUrl = process.env.NEXT_PUBLIC_API_URL || "https://xaviourbeauty-store.vercel.app";
const normalizedApiUrl = configuredApiUrl.replace(/\/+$/, "");
const API_BASE = /\/api$/i.test(normalizedApiUrl) ? normalizedApiUrl : `${normalizedApiUrl}/api`;

type ProductSeo = { name?: string; description?: string; slug?: string; images?: string[]; price?: number; updatedAt?: string };

async function getProduct(slug: string): Promise<ProductSeo | null> {
  try {
    const res = await fetch(`${API_BASE}/products/${encodeURIComponent(slug)}`, { next: { revalidate: 3600 } });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.product || null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) {
    return { title: "Product Not Found", robots: { index: false, follow: false } };
  }
  const title = `${product.name || "Product"} | Buy Online`;
  const rawDesc = (product.description || "").replace(/\s+/g, " ").trim();
  const description = rawDesc.length > 160 ? `${rawDesc.slice(0, 157)}...` : rawDesc || `Buy ${product.name || "this product"} from ${SITE_NAME}. Professional beauty and salon equipment in Nigeria.`;
  const canonical = `/products/${product.slug || slug}`;
  const image = product.images?.[0] ? (product.images[0].startsWith("http") ? product.images[0] : new URL(product.images[0], SITE_URL).toString()) : SITE_OG_IMAGE;
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      type: "website",
      title: `${title} | ${SITE_NAME}`,
      description,
      url: canonical,
      images: [{ url: image, alt: product.name || "Product image" }],
    },
    twitter: { card: "summary_large_image", title: `${title} | ${SITE_NAME}`, description, images: [image] },
  };
}

async function ProductDetailContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();
  return <ProductDetailClient />;
}

export default function ProductDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<div className="p-8">Loading...</div>}>
      <ProductDetailContent params={params} />
    </Suspense>
  );
}