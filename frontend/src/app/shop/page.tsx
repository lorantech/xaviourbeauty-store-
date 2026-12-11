import type { Metadata } from "next";
import { Suspense } from "react";
import ShopClient from "./ShopClient";

export const metadata: Metadata = {
  title: "Shop Beauty & Salon Equipment",
  description:
    "Browse Xaviour Beauty Store's collection of professional beauty, skincare, spa, and salon equipment. Filter by category, price, and availability.",
  alternates: {
    canonical: "/shop",
  },
  openGraph: {
    title: "Shop Beauty & Salon Equipment | Xaviour Beauty Store",
    description:
      "Browse Xaviour Beauty Store's collection of professional beauty, skincare, spa, and salon equipment. Filter by category, price, and availability.",
    url: "/shop",
  },
  twitter: {
    title: "Shop Beauty & Salon Equipment | Xaviour Beauty Store",
    description:
      "Browse Xaviour Beauty Store's collection of professional beauty, skincare, spa, and salon equipment. Filter by category, price, and availability.",
  },
};

export default function ShopPage() {
  return (
    <Suspense fallback={<div className="p-8">Loading...</div>}>
      <ShopClient />
    </Suspense>
  );
}
