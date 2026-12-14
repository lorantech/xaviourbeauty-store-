"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useCart } from "@/contexts/CartContext";
import { api } from "@/lib/api";

function formatNaira(amount: number) {
  return `?${Number(amount || 0).toLocaleString()}`;
}

export default function ClientPage() {
  const router = useRouter();
  const { cart, loading, refresh, updateItem, removeItem } = useCart();
  const [shippingFee, setShippingFee] = useState(0);
  const [freeShippingThreshold, setFreeShippingThreshold] = useState<number | null>(null);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    api.get("/orders/bank-details").then((r) => {
      setShippingFee(Number(r.data?.shippingFee || 0));
      setFreeShippingThreshold(r.data?.freeShippingThreshold === null || r.data?.freeShippingThreshold === undefined ? null : Number(r.data.freeShippingThreshold));
    }).catch(() => {});
  }, []);

  const items = cart?.items || [];
  const subtotal = items.reduce((a, i: any) => a + Number(i.priceSnapshot || 0) * Number(i.quantity || 0), 0);
  const shipping = freeShippingThreshold !== null && subtotal >= freeShippingThreshold ? 0 : (items.length > 0 ? shippingFee : 0);
  const total = subtotal + shipping;

  return (
    <>
      <Navbar />
      <main className="max-w-5xl mx-auto px-4 py-8 flex-1">
        <h1 className="text-2xl font-bold mb-6">Your Cart</h1>
        {loading && <p>Loading...</p>}
        {!loading && items.length === 0 && (
          <div className="text-center py-12">
            <p className="text-zinc-500 mb-4">Your cart is empty.</p>
            <Link href="/shop" className="bg-brand text-white px-6 py-2 rounded-full">Shop now</Link>
          </div>
        )}
        {items.length > 0 && (
          <div className="grid md:grid-cols-3 gap-6">
            <div className="md:col-span-2 space-y-4">
              {items.map((item: any) => {
                const p = item.product;
                const img = p?.images?.[0] ? (p.images[0].startsWith("http") ? p.images[0] : p.images[0]) : "/placeholder.svg";
                const variant = item.variantLabel || (Array.isArray(item.selectedOptions) ? item.selectedOptions.map((o: any) => `${o.name}: ${o.value}`).join(", ") : "");
                return (
                  <div key={item._id} className="flex gap-4 border border-border rounded-lg p-4">
                    <img src={img} alt={p?.name ? `${p.name} cart item` : "Cart product image"} className="w-20 h-20 object-cover rounded" />
                    <div className="flex-1">
                      <p className="font-medium">{p?.name}</p>
                      {variant && <p className="text-xs text-zinc-500 mt-0.5">{variant}</p>}
                      <p className="text-brand font-bold">{formatNaira(Number(item.priceSnapshot))}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <input type="number" min={1} value={item.quantity} onChange={(e) => updateItem(item._id, Math.max(1, Number(e.target.value) || 1))} className="w-16 px-2 py-1 border border-border rounded" />
                        <button onClick={() => removeItem(item._id)} className="text-red-500 text-sm">Remove</button>
                      </div>
                    </div>
                    <div className="text-sm font-medium text-zinc-700">{formatNaira(Number(item.priceSnapshot) * Number(item.quantity))}</div>
                  </div>
                );
              })}
            </div>
            <div className="border border-border rounded-lg p-4 h-fit">
              <h2 className="font-bold mb-4">Order Summary</h2>
              <div className="flex justify-between text-sm mb-2"><span>Subtotal</span><span>{formatNaira(subtotal)}</span></div>
              <div className="flex justify-between text-sm mb-2"><span>Delivery</span><span>{shipping === 0 ? "Free / Confirmed at checkout" : formatNaira(shipping)}</span></div>
              <div className="flex justify-between font-bold border-t border-border pt-2 mt-2"><span>Total</span><span>{formatNaira(total)}</span></div>
              <button onClick={() => router.push("/checkout")} className="w-full mt-4 bg-brand text-white py-2 rounded-full">Proceed to Checkout</button>
              <p className="text-xs text-zinc-500 mt-2">Final total is confirmed securely on the server during checkout.</p>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}
