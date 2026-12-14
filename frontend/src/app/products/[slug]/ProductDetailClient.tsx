"use client";

import { useEffect, useMemo, useState, Suspense } from "react";
import { useParams, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";
import { Star, ShoppingCart, Zap, CheckCircle, Truck, ShieldCheck, Package } from "lucide-react";

type SelectedOptions = Record<string, string>;

function formatNaira(amount: number) {
  return `?${Number(amount || 0).toLocaleString()}`;
}

function ProductDetailInner() {
  const { slug } = useParams() as { slug: string };
  const router = useRouter();
  const [product, setProduct] = useState<any>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [qty, setQty] = useState(1);
  const [selected, setSelected] = useState<SelectedOptions>({});
  const [adding, setAdding] = useState(false);
  const [buying, setBuying] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: "", text: "" });
  const { addItem } = useCart();
  const { user } = useAuth();

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get(`/products/${slug}`);
        setProduct(data.product);
        const initial: SelectedOptions = {};
        for (const v of data.product?.variants || []) {
          if (v?.name && Array.isArray(v.options) && v.options.length > 0) initial[v.name] = "";
        }
        setSelected(initial);
        const r = await api.get(`/reviews/product/${data.product._id}`);
        setReviews(r.data.reviews || []);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    })();
  }, [slug]);

  const variants = useMemo(() => (Array.isArray(product?.variants) ? product.variants.filter((v: any) => v?.name && Array.isArray(v.options) && v.options.length > 0) : []), [product]);
  const missingVariant = useMemo(() => variants.find((v: any) => !selected[v.name]), [variants, selected]);
  const selectedOptions = useMemo(() => variants.map((v: any) => ({ name: v.name, value: selected[v.name] })).filter((o: any) => o.value), [variants, selected]);
  const subtotal = Number(product?.price || 0) * Math.max(1, qty);

  const requireSelection = () => {
    if (missingVariant) {
      setNotice({ type: "error", text: `Please select ${missingVariant.name} before continuing.` });
      return false;
    }
    if (qty < 1) { setNotice({ type: "error", text: "Quantity must be at least 1." }); return false; }
    if (product?.stockQuantity < qty) { setNotice({ type: "error", text: "Selected quantity exceeds available stock." }); return false; }
    return true;
  };

  const handleAddToCart = async () => {
    if (!product || !requireSelection()) return;
    setAdding(true);
    setNotice(null);
    try {
      await addItem(product._id, qty, selectedOptions);
      setNotice({ type: "success", text: "Product added to cart." });
    } catch (e: any) {
      setNotice({ type: "error", text: e?.response?.data?.message || "Could not add product to cart." });
    } finally { setAdding(false); }
  };

  const handleBuyNow = async () => {
    if (!product || !requireSelection()) return;
    setBuying(true);
    setNotice(null);
    try {
      const snapshot = [{
        productId: product._id,
        name: product.name,
        image: product.images?.[0] || "/placeholder.svg",
        quantity: qty,
        unitPrice: Number(product.price || 0),
        selectedOptions,
        variantLabel: selectedOptions.map((o: any) => `${o.name}: ${o.value}`).join(", "),
      }];
      const payload = { mode: "buy_now", items: [{ productId: product._id, quantity: qty, selectedOptions }], snapshot, createdAt: Date.now() };
      sessionStorage.setItem("xbs_checkout_direct", JSON.stringify(payload));
      router.push("/checkout?mode=buy-now");
    } catch {
      setNotice({ type: "error", text: "Could not start checkout. Please try again." });
      setBuying(false);
    }
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    try {
      await api.post(`/reviews/product/${product._id}`, reviewForm);
      setNotice({ type: "success", text: "Review submitted for moderation." });
      setReviewForm({ rating: 5, title: "", text: "" });
    } catch (err: any) {
      setNotice({ type: "error", text: err?.response?.data?.message || "Could not submit review." });
    }
  };

  if (loading) return <div className="p-8">Loading...</div>;
  if (!product) return <div className="p-8">Product not found</div>;

  const images = Array.isArray(product.images) && product.images.length > 0 ? product.images : ["/placeholder.svg"];
  const img = images[0] ? (images[0].startsWith("http") ? images[0] : images[0]) : "/placeholder.svg";
  const inStock = Number(product.stockQuantity) > 0;

  return (
    <>
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 py-8 flex-1">
        <div className="grid md:grid-cols-2 gap-8">
          <div>
            <div className="bg-muted rounded-xl overflow-hidden border border-border">
              <img src={img} alt={product.name ? `${product.name} - Xaviour Beauty Store` : "Product image"} className="w-full h-full object-cover" />
            </div>
            {images.length > 1 && (
              <div className="grid grid-cols-4 gap-2 mt-3">
                {images.slice(0, 4).map((src: string, i: number) => (
                  <div key={i} className="aspect-square rounded-lg overflow-hidden border border-border bg-muted">
                    <img src={src.startsWith("http") ? src : src} alt={`${product.name} image ${i + 1}`} className="w-full h-full object-cover" />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <p className="text-sm text-zinc-500 mb-2">{product.category?.name || "Beauty Equipment"}</p>
            <h1 className="text-2xl md:text-3xl font-bold">{product.name}</h1>
            <div className="flex items-center gap-2 mt-2">
              <div className="flex text-brand">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} size={16} fill={i < Math.round(product.rating || 0) ? "currentColor" : "none"} />
                ))}
              </div>
              <span className="text-sm text-zinc-500">({product.reviewCount || 0} reviews)</span>
            </div>

            <div className="mt-4 flex items-end gap-3 flex-wrap">
              <span className="text-3xl font-bold text-brand">{formatNaira(product.price)}</span>
              {product.originalPrice && product.originalPrice > product.price && (
                <span className="text-zinc-400 line-through">{formatNaira(product.originalPrice)}</span>
              )}
              {product.originalPrice && product.originalPrice > product.price && (
                <span className="text-xs font-medium bg-green-100 text-green-700 px-2 py-1 rounded-full">Save {formatNaira(product.originalPrice - product.price)}</span>
              )}
            </div>

            <p className="mt-4 text-zinc-600 leading-relaxed whitespace-pre-line">{product.description}</p>

            <div className="mt-4 flex flex-wrap gap-3 text-sm">
              <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full ${inStock ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
                <CheckCircle size={14} /> {inStock ? `In stock (${product.stockQuantity} available)` : "Out of stock"}
              </span>
              {product.deliveryInformation && <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-muted text-zinc-700"><Truck size={14} /> Delivery info available</span>}
              {product.warrantyInformation && <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-muted text-zinc-700"><ShieldCheck size={14} /> Warranty info available</span>}
            </div>

            {variants.length > 0 && (
              <div className="mt-6 space-y-4">
                {variants.map((v: any) => (
                  <div key={v.name}>
                    <label className="block text-sm font-medium mb-2">{v.name} <span className="text-red-500">*</span></label>
                    <div className="flex flex-wrap gap-2">
                      {(v.options || []).map((opt: string) => {
                        const active = selected[v.name] === opt;
                        return (
                          <button key={opt} type="button" onClick={() => setSelected((s) => ({ ...s, [v.name]: opt }))} className={`px-3 py-2 rounded-lg border text-sm ${active ? "border-brand bg-brand text-white" : "border-border bg-white hover:border-brand"}`}>
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-6 space-y-3">
              <div>
                <label className="block text-sm font-medium mb-2">Quantity</label>
                <div className="flex items-center gap-3">
                  <input type="number" min={1} max={Math.max(1, Number(product.stockQuantity || 1))} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))} className="w-24 px-3 py-2 border border-border rounded-lg" />
                  <span className="text-sm text-zinc-500">Subtotal: <span className="font-semibold text-zinc-900">{formatNaira(subtotal)}</span></span>
                </div>
              </div>

              {notice && <div className={`text-sm rounded-lg px-3 py-2 ${notice.type === "success" ? "bg-green-50 text-green-700 border border-green-200" : "bg-red-50 text-red-700 border border-red-200"}`}>{notice.text}</div>}

              <div className="flex flex-col sm:flex-row gap-3">
                <button onClick={handleBuyNow} disabled={!inStock || buying} className="flex-1 inline-flex items-center justify-center gap-2 bg-brand hover:bg-brand-dark text-white px-6 py-3 rounded-full font-medium transition disabled:opacity-50">
                  <Zap size={18} /> {buying ? "Opening checkout..." : "Buy Now"}
                </button>
                <button onClick={handleAddToCart} disabled={!inStock || adding} className="flex-1 inline-flex items-center justify-center gap-2 border border-brand text-brand hover:bg-brand/5 px-6 py-3 rounded-full font-medium transition disabled:opacity-50">
                  <ShoppingCart size={18} /> {adding ? "Adding..." : "Add to Cart"}
                </button>
              </div>
              <p className="text-xs text-zinc-500">Buy Now takes you to checkout for this product. Add to Cart keeps shopping for multiple items.</p>
            </div>
          </div>
        </div>

        <section className="mt-10 grid md:grid-cols-2 gap-6">
          <div className="border border-border rounded-xl p-5">
            <h2 className="text-lg font-semibold mb-3 flex items-center gap-2"><Package size={18} /> Product Details</h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-4"><dt className="text-zinc-500">Price</dt><dd className="font-medium">{formatNaira(product.price)}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-zinc-500">Availability</dt><dd className="font-medium">{inStock ? "In stock" : "Out of stock"}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-zinc-500">Category</dt><dd className="font-medium">{product.category?.name || "-"}</dd></div>
              {product.sku && <div className="flex justify-between gap-4"><dt className="text-zinc-500">SKU</dt><dd className="font-medium">{product.sku}</dd></div>}
            </dl>
            {Array.isArray(product.specifications) && product.specifications.length > 0 && (
              <div className="mt-4">
                <h3 className="font-medium mb-2">Specifications</h3>
                <ul className="text-sm space-y-1 text-zinc-600">
                  {product.specifications.map((s: any, i: number) => (s?.key || s?.value) ? <li key={i}><span className="text-zinc-800">{s.key}:</span> {s.value}</li> : null)}
                </ul>
              </div>
            )}
            {Array.isArray(product.includedAccessories) && product.includedAccessories.length > 0 && (
              <div className="mt-4">
                <h3 className="font-medium mb-2">Included Accessories</h3>
                <ul className="text-sm space-y-1 text-zinc-600 list-disc list-inside">{product.includedAccessories.map((a: string, i: number) => <li key={i}>{a}</li>)}</ul>
              </div>
            )}
          </div>
          <div className="border border-border rounded-xl p-5 space-y-4">
            <div>
              <h2 className="text-lg font-semibold mb-2 flex items-center gap-2"><Truck size={18} /> Delivery Information</h2>
              <p className="text-sm text-zinc-600 whitespace-pre-line">{product.deliveryInformation || "Delivery is available across Nigeria. Final delivery fee is confirmed at checkout based on your order and store delivery settings."}</p>
            </div>
            <div>
              <h2 className="text-lg font-semibold mb-2 flex items-center gap-2"><ShieldCheck size={18} /> Warranty / Support</h2>
              <p className="text-sm text-zinc-600 whitespace-pre-line">{product.warrantyInformation || "For warranty and product support, contact Xaviour Beauty Store after purchase."}</p>
            </div>
          </div>
        </section>

        <section className="mt-12">
          <h2 className="text-xl font-bold mb-4">Reviews</h2>
          {reviews.length === 0 && <p className="text-zinc-500">No reviews yet.</p>}
          <div className="space-y-4">
            {reviews.map((r: any) => (
              <div key={r._id} className="border border-border rounded-lg p-4">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{r.user?.name || "Customer"}</span>
                  <div className="flex text-brand">{Array.from({ length: 5 }).map((_, i) => (<Star key={i} size={14} fill={i < r.rating ? "currentColor" : "none"} />))}</div>
                </div>
                {r.title && <p className="font-medium mt-1">{r.title}</p>}
                <p className="text-zinc-600 text-sm mt-1">{r.text}</p>
              </div>
            ))}
          </div>

          {user && (
            <form onSubmit={submitReview} className="mt-6 border border-border rounded-lg p-4 space-y-3">
              <h3 className="font-semibold">Write a review</h3>
              <div>
                <label className="text-sm">Rating</label>
                <select value={reviewForm.rating} onChange={(e) => setReviewForm({ ...reviewForm, rating: Number(e.target.value) })} className="ml-2 border border-border rounded px-2 py-1">
                  {[5,4,3,2,1].map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </div>
              <input placeholder="Title" value={reviewForm.title} onChange={(e) => setReviewForm({ ...reviewForm, title: e.target.value })} className="w-full px-3 py-2 border border-border rounded" />
              <textarea placeholder="Your review" value={reviewForm.text} onChange={(e) => setReviewForm({ ...reviewForm, text: e.target.value })} className="w-full px-3 py-2 border border-border rounded" rows={3} required />
              <button type="submit" className="bg-brand text-white px-4 py-2 rounded-full">Submit</button>
            </form>
          )}
        </section>
      </main>
      <Footer />
    </>
  );
}

export default function ProductDetailClient() {
  return (
    <Suspense fallback={<div className="p-8">Loading...</div>}>
      <ProductDetailInner />
    </Suspense>
  );
}
