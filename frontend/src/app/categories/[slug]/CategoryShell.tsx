"use client";

import { Suspense } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

export default function CategoryShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Suspense fallback={<div className="h-16 border-b border-border" />}>
        <Navbar />
      </Suspense>
      {children}
      <Footer />
    </>
  );
}