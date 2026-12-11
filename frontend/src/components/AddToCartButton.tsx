"use client";

import { ShoppingCart } from "lucide-react";
import { useCart } from "@/contexts/CartContext";

export default function AddToCartButton({ productId }: { productId: string }) {
  const { addItem } = useCart();
  return (
    <button
      onClick={() => addItem(productId, 1)}
      className="p-2 rounded-full bg-brand text-white hover:bg-brand-dark transition"
      aria-label="Add to cart"
    >
      <ShoppingCart size={16} />
    </button>
  );
}