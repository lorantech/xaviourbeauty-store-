import type { Metadata } from "next";
import HomePageClient from "./HomePageClient";

export const metadata: Metadata = {
  title: "Professional Beauty & Salon Equipment in Nigeria",
  description:
    "Shop professional beauty, skincare, spa, and salon equipment at Xaviour Beauty Store. Browse quality machines, furniture, and accessories for beauty professionals in Nigeria.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "Professional Beauty & Salon Equipment in Nigeria | Xaviour Beauty Store",
    description:
      "Shop professional beauty, skincare, spa, and salon equipment at Xaviour Beauty Store. Browse quality machines, furniture, and accessories for beauty professionals in Nigeria.",
    url: "/",
  },
  twitter: {
    title: "Professional Beauty & Salon Equipment in Nigeria | Xaviour Beauty Store",
    description:
      "Shop professional beauty, skincare, spa, and salon equipment at Xaviour Beauty Store. Browse quality machines, furniture, and accessories for beauty professionals in Nigeria.",
  },
};

export default function Page() {
  return <HomePageClient />;
}
