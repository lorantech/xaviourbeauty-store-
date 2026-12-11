import type { Metadata } from "next";
import TestimonialsClient from "./TestimonialsClient";

export const metadata: Metadata = {
  title: "Customer Testimonials",
  description:
    "Read customer testimonials and reviews about Xaviour Beauty Store's professional beauty, spa, and salon equipment and service.",
  alternates: { canonical: "/testimonials" },
  openGraph: {
    title: "Customer Testimonials | Xaviour Beauty Store",
    description:
      "Read customer testimonials and reviews about Xaviour Beauty Store's professional beauty, spa, and salon equipment and service.",
    url: "/testimonials",
  },
  twitter: {
    card: "summary_large_image",
    title: "Customer Testimonials | Xaviour Beauty Store",
    description:
      "Read customer testimonials and reviews about Xaviour Beauty Store's professional beauty, spa, and salon equipment and service.",
  },
};

export default function TestimonialsPage() {
  return <TestimonialsClient />;
}
