"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function ClientPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/admin/products?action=new");
  }, [router]);
  return null;
}
