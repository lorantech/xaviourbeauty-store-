import type { Metadata } from "next";
import CeoCornerClient from "./CeoCornerClient";

export const metadata: Metadata = {
  title: "CEO Corner",
  description:
    "Read messages and insights from the CEO of Xaviour Beauty Store about our mission, quality standards, and commitment to beauty professionals.",
  alternates: { canonical: "/ceo-corner" },
  openGraph: {
    title: "CEO Corner | Xaviour Beauty Store",
    description:
      "Read messages and insights from the CEO of Xaviour Beauty Store about our mission, quality standards, and commitment to beauty professionals.",
    url: "/ceo-corner",
  },
  twitter: {
    card: "summary_large_image",
    title: "CEO Corner | Xaviour Beauty Store",
    description:
      "Read messages and insights from the CEO of Xaviour Beauty Store about our mission, quality standards, and commitment to beauty professionals.",
  },
};

export default function CeoCornerPage() {
  return <CeoCornerClient />;
}
