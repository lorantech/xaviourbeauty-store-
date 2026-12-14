"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { api } from "@/lib/api";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";

type BankDetails = { bankName: string; accountName: string; accountNumber: string; instructions?: string };
type DirectItem = { productId: string; quantity: number; selectedOptions?: { name: string; value: string }[] };

function formatNaira(amount: number) {
  return `?${Number(amount || 0).toLocaleString()}`;
}

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export default function ClientPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { cart, refresh } = useCart();
  const [buyNowMode, setBuyNowMode] = useState(false);
  const [directItems, setDirectItems] = useState<DirectItem[]>([]);
  const [directLines, setDirectLines] = useState<any[]>([]);
  const [loadingDirect, setLoadingDirect] = useState(false);
  const [form, setForm] = useState({
    fullName: user?.name || "",
    email: user?.email || "",
    phone: "",
    address: "",
    city: "",
    state: "",
    country: "Nigeria",
    instructions: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"paystack" | "bank_transfer">("bank_transfer");
  const [bankDetails, setBankDetails] = useState<BankDetails | null>(null);
  const [shippingFee, setShippingFee] = useState(0);
  const [freeShippingThreshold, setFreeShippingThreshold] = useState<number | null>(null);
  const [order, setOrder] = useState<any>(null);
  const [orderToken, setOrderToken] = useState<string | null>(null);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [declaredAmount, setDeclaredAmount] = useState("");
  const [payerName, setPayerName] = useState("");
  const [payerBank, setPayerBank] = useState("");
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [receiptSubmitted, setReceiptSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [storeWhatsapp, setStoreWhatsapp] = useState("");

  useEffect(() => {
    setForm((f) => ({ ...f, fullName: user?.name || f.fullName, email: user?.email || f.email }));
  }, [user]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const mode = params.get("mode");
    if (mode === "buy-now") {
      try {
        const raw = sessionStorage.getItem("xbs_checkout_direct");
        if (raw) {
          const parsed = JSON.parse(raw);
          const items = Array.isArray(parsed?.items) ? parsed.items.filter((i: any) => i?.productId) : [];
          if (items.length > 0) {
            setBuyNowMode(true);
            setDirectItems(items);
          }
        }
      } catch {}
    }
  }, []);

  useEffect(() => {
    if (!buyNowMode || directItems.length === 0) { setDirectLines([]); return; }
    // Buy-now uses the product snapshot saved at click time for display.
    // The backend re-validates product, price, stock, and totals from the database.
    try {
      const raw = sessionStorage.getItem("xbs_checkout_direct");
      if (raw) {
        const parsed = JSON.parse(raw);
        const snap = Array.isArray(parsed?.snapshot) ? parsed.snapshot : [];
        if (snap.length > 0) {
          setDirectLines(snap.map((s: any) => ({ ...s, product: { name: s.name, price: s.unitPrice, images: [s.image] } })));
          return;
        }
      }
    } catch {}
    setDirectLines([]);
  }, [buyNowMode, directItems]);

  useEffect(() => {
    api.get("/orders/bank-details").then((r) => {
      if (r.data?.bank) setBankDetails(r.data.bank);
      setShippingFee(Number(r.data?.shippingFee || 0));
      setFreeShippingThreshold(r.data?.freeShippingThreshold === null || r.data?.freeShippingThreshold === undefined ? null : Number(r.data.freeShippingThreshold));
      const raw = String(r.data?.whatsappNumber || "");
      const digits = raw.replace(/\D/g, "");
      if (digits) setStoreWhatsapp(digits.startsWith("0") ? `234${digits.slice(1)}` : digits);
    }).catch(() => {
      setBankDetails({ bankName: "UBA", accountName: "Xaviour Beauty Store Ventures", accountNumber: "1027152497", instructions: "Transfer the exact total amount and upload your payment receipt below for verification." });
    });
  }, []);

  const cartLines = useMemo(() => ((cart?.items || []) as any[]).map((i: any) => ({
    key: i._id,
    productId: i.product?._id || i.product,
    name: i.product?.name || "Product",
    image: i.product?.images?.[0] || "/placeholder.svg",
    quantity: Number(i.quantity || 0),
    unitPrice: Number(i.priceSnapshot ?? i.product?.price ?? 0),
    variantLabel: i.variantLabel || (Array.isArray(i.selectedOptions) ? i.selectedOptions.map((o: any) => `${o.name}: ${o.value}`).join(", ") : ""),
    selectedOptions: i.selectedOptions || [],
  })), [cart]);

  const effectiveBuyNowLines = useMemo(() => {
    if (!buyNowMode) return [];
    return directLines.map((s: any, idx: number) => ({
      key: `direct-${idx}`,
      productId: s.productId,
      name: s.name || "Product",
      image: s.image || "/placeholder.svg",
      quantity: Number(s.quantity || 1),
      unitPrice: Number(s.unitPrice || 0),
      variantLabel: s.variantLabel || (Array.isArray(s.selectedOptions) ? s.selectedOptions.map((o: any) => `${o.name}: ${o.value}`).join(", ") : ""),
      selectedOptions: s.selectedOptions || [],
    }));
  }, [buyNowMode, directLines]);

  const lines = buyNowMode ? effectiveBuyNowLines : cartLines;
  const subtotal = lines.reduce((sum: number, i: any) => sum + Number(i.unitPrice || 0) * Number(i.quantity || 0), 0);
  const shipping = freeShippingThreshold !== null && subtotal >= freeShippingThreshold ? 0 : (lines.length > 0 ? shippingFee : 0);
  const total = subtotal + shipping;
  const hasItems = lines.length > 0;

  const createOrder = async () => {
    if (!hasItems) throw new Error(buyNowMode ? "No product selected for checkout." : "Your cart is empty.");
    if (!form.fullName.trim() || !form.email.trim() || !form.phone.trim() || !form.address.trim() || !form.city.trim() || !form.state.trim()) {
      throw new Error("Please complete all required delivery details.");
    }
    if (!isValidEmail(form.email)) throw new Error("Please enter a valid email address.");

    const payload: any = {
      paymentMethod,
      delivery: {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        country: form.country,
        instructions: form.instructions.trim(),
      },
      deliveryMethod: "standard",
    };
    if (buyNowMode) {
      payload.items = directItems.map((it) => ({ productId: it.productId, quantity: Number(it.quantity || 1), selectedOptions: it.selectedOptions || [] }));
    }

    const { data } = await api.post("/orders", payload);
    setOrder(data.order);
    setOrderToken(data.orderAccessToken || null);
    if (buyNowMode) {
      try { sessionStorage.removeItem("xbs_checkout_direct"); } catch {}
    }
    return data;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const orderData = order ? { order, orderAccessToken: orderToken } : await createOrder();
      const orderIdRes = orderData.order._id;
      const { data: payData } = await api.post("/payments/initialize", { orderId: orderIdRes, method: paymentMethod, orderAccessToken: orderData.orderAccessToken || orderToken });
      if (paymentMethod === "bank_transfer") {
        setBankDetails(payData.account);
        setOrder((prev: any) => ({ ...(prev || orderData.order), ...payData.order, paymentReference: payData.reference, total: payData.order?.total ?? prev?.total ?? orderData.order?.total }));
        await refresh();
        return;
      }
      window.location.href = payData.authorization_url;
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Checkout failed");
    } finally {
      setLoading(false);
    }
  };

  const copyAccount = async () => {
    if (!bankDetails?.accountNumber) return;
    await navigator.clipboard.writeText(bankDetails.accountNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const submitReceipt = async () => {
    if (!order?._id || !receiptFile) {
      setError("Please upload your payment receipt before confirming.");
      return;
    }
    setError("");
    setUploadingReceipt(true);
    try {
      const fd = new FormData();
      fd.append("file", receiptFile);
      const up = await api.post("/upload/receipt", fd, { headers: { "Content-Type": "multipart/form-data" } });
      await api.post("/payments/bank-transfer/submit", {
        orderId: order._id,
        proofUrl: up.data.url,
        paidBy: payerName.trim() || form.fullName,
        bankName: payerBank.trim() || bankDetails?.bankName,
        declaredAmount: declaredAmount ? Number(declaredAmount) : undefined,
        note: payerBank.trim() ? `Bank used: ${payerBank.trim()}` : undefined,
        orderAccessToken: orderToken,
      });
      setReceiptSubmitted(true);
      await refresh();
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to submit receipt");
    } finally {
      setUploadingReceipt(false);
    }
  };

  const whatsappLink = useMemo(() => {
    const digits = storeWhatsapp.replace(/\D/g, "");
    if (!digits) return "";
    const amount = Number(order?.total || total || 0).toLocaleString();
    const msg = encodeURIComponent(`Hello Xaviour Beauty Store, I have made payment for order ${order?.orderNumber || ""}. Amount: NGN ${amount}. I will send my receipt now.`);
    return `https://wa.me/${digits}?text=${msg}`;
  }, [order?.orderNumber, order?.total, total, storeWhatsapp]);

  const confirmed = paymentMethod === "bank_transfer" && !!order && (order.paymentReference || order.orderNumber);
  const showBankStep = confirmed;
  const displayTotal = Number(order?.total || total || 0);

  return (
    <>
      <Navbar />
      <main className="max-w-6xl mx-auto px-4 py-8 flex-1">
        <h1 className="text-2xl font-bold mb-2">Checkout</h1>
        <p className="text-sm text-zinc-500 mb-6">{buyNowMode ? "Buy Now checkout" : "Checkout from your cart"}. Guest checkout is supported.</p>

        <div className="grid lg:grid-cols-5 gap-8">
          <div className="lg:col-span-3">
            {!receiptSubmitted ? (
              <form onSubmit={submit} className="space-y-5">
                <div className="border border-border rounded-xl p-5 bg-white">
                  <h2 className="font-semibold mb-4">Customer & Delivery Details</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <label className="text-sm">
                      <span className="block mb-1 text-zinc-600">Full name *</span>
                      <input required placeholder="Full name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="w-full px-3 py-2 border border-border rounded" />
                    </label>
                    <label className="text-sm">
                      <span className="block mb-1 text-zinc-600">Email address *</span>
                      <input required type="email" placeholder="Email address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 border border-border rounded" />
                    </label>
                    <label className="text-sm">
                      <span className="block mb-1 text-zinc-600">Phone number *</span>
                      <input required placeholder="Phone number" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 border border-border rounded" />
                    </label>
                    <label className="text-sm">
                      <span className="block mb-1 text-zinc-600">State *</span>
                      <input required placeholder="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="w-full px-3 py-2 border border-border rounded" />
                    </label>
                    <label className="text-sm md:col-span-2">
                      <span className="block mb-1 text-zinc-600">Delivery address *</span>
                      <input required placeholder="Street address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full px-3 py-2 border border-border rounded" />
                    </label>
                    <label className="text-sm">
                      <span className="block mb-1 text-zinc-600">City *</span>
                      <input required placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full px-3 py-2 border border-border rounded" />
                    </label>
                    <label className="text-sm">
                      <span className="block mb-1 text-zinc-600">Country</span>
                      <input required placeholder="Country" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} className="w-full px-3 py-2 border border-border rounded" />
                    </label>
                    <label className="text-sm md:col-span-2">
                      <span className="block mb-1 text-zinc-600">Delivery instructions (optional)</span>
                      <textarea placeholder="Any delivery note for the rider/store" value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} className="w-full px-3 py-2 border border-border rounded min-h-20" />
                    </label>
                  </div>
                </div>

                <div className="border border-border rounded-xl p-5 bg-white space-y-3">
                  <p className="font-semibold">Payment Method</p>
                  <label className="flex items-center gap-2 p-3 border rounded cursor-pointer">
                    <input type="radio" checked={paymentMethod === "bank_transfer"} onChange={() => setPaymentMethod("bank_transfer")} />
                    <span>Bank Transfer / Manual Payment</span>
                  </label>
                  <label className="flex items-center gap-2 p-3 border rounded cursor-pointer">
                    <input type="radio" checked={paymentMethod === "paystack"} onChange={() => setPaymentMethod("paystack")} />
                    <span>Pay with Card/Bank (Paystack)</span>
                  </label>
                </div>

                {error && <p className="text-red-500 text-sm">{error}</p>}

                {!showBankStep && (
                  <button type="submit" disabled={loading || !hasItems} className="w-full bg-brand text-white py-3 rounded-full font-medium disabled:opacity-60">
                    {loading ? "Processing..." : paymentMethod === "bank_transfer" ? "Continue to Bank Transfer" : "Pay Securely with Paystack"}
                  </button>
                )}
              </form>
            ) : (
              <div className="bg-green-50 border border-green-200 rounded-lg p-6 space-y-3">
                <h2 className="text-xl font-bold text-green-800">Order received</h2>
                <p className="text-green-700">Your receipt has been uploaded successfully. Our team will verify your payment and confirm your order.</p>
                <div className="text-sm text-green-800 space-y-1">
                  <p><strong>Order Reference:</strong> {order?.orderNumber}</p>
                  <p><strong>Amount:</strong> {formatNaira(displayTotal)}</p>
                  <p><strong>Status:</strong> Awaiting payment verification</p>
                </div>
                <div className="flex gap-2 pt-2">
                  <button onClick={() => router.push(user ? "/account" : "/")} className="bg-brand text-white px-4 py-2 rounded">{user ? "View My Orders" : "Continue Shopping"}</button>
                </div>
              </div>
            )}

            {showBankStep && !receiptSubmitted && bankDetails && (
              <div className="mt-6 border rounded-lg p-5 space-y-4 bg-amber-50/40">
                <h2 className="text-lg font-semibold">Bank Transfer Details</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div className="bg-white border rounded p-3"><p className="text-zinc-500">Bank Name</p><p className="font-medium">{bankDetails.bankName}</p></div>
                  <div className="bg-white border rounded p-3"><p className="text-zinc-500">Account Name</p><p className="font-medium">{bankDetails.accountName}</p></div>
                  <div className="bg-white border rounded p-3 flex items-center justify-between gap-2">
                    <div><p className="text-zinc-500">Account Number</p><p className="font-medium">{bankDetails.accountNumber}</p></div>
                    <button type="button" onClick={copyAccount} className="px-3 py-1.5 text-sm border rounded bg-white">{copied ? "Copied" : "Copy"}</button>
                  </div>
                  <div className="bg-white border rounded p-3"><p className="text-zinc-500">Amount</p><p className="font-medium">{formatNaira(displayTotal)}</p></div>
                  <div className="bg-white border rounded p-3 sm:col-span-2"><p className="text-zinc-500">Order Reference</p><p className="font-medium">{order?.orderNumber}</p></div>
                </div>
                <div className="text-sm bg-white border rounded p-3">
                  <p className="font-medium mb-1">Payment Instructions</p>
                  <p className="text-zinc-600">{bankDetails.instructions || "Transfer the exact amount and upload your receipt for verification."}</p>
                </div>
                <div className="bg-white border rounded p-4 space-y-3">
                  <label className="block text-sm font-medium">Upload payment receipt <span className="text-red-500">*</span></label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="text-sm"><span className="block mb-1 text-zinc-600">Name used for transfer</span><input value={payerName} onChange={(e) => setPayerName(e.target.value)} placeholder={form.fullName || "Payer name"} className="w-full px-3 py-2 border border-border rounded" /></label>
                    <label className="text-sm"><span className="block mb-1 text-zinc-600">Bank you paid from</span><input value={payerBank} onChange={(e) => setPayerBank(e.target.value)} placeholder="e.g. GTBank" className="w-full px-3 py-2 border border-border rounded" /></label>
                    <label className="text-sm sm:col-span-2"><span className="block mb-1 text-zinc-600">Amount transferred (NGN)</span><input type="number" min="0" value={declaredAmount} onChange={(e) => setDeclaredAmount(e.target.value)} placeholder={String(order?.total || total || "")} className="w-full px-3 py-2 border border-border rounded" /></label>
                  </div>
                  <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => setReceiptFile(e.target.files?.[0] || null)} className="w-full text-sm" />
                  <p className="text-xs text-zinc-500">Accepted: JPG, PNG, WEBP, PDF. Max 10MB.</p>
                  {error && <p className="text-red-500 text-sm">{error}</p>}
                  <div className="flex flex-col sm:flex-row gap-2">
                    {whatsappLink && <a href={whatsappLink} target="_blank" rel="noreferrer" className="flex-1 inline-flex items-center justify-center border border-green-600 text-green-700 py-3 rounded-full font-medium hover:bg-green-50">Send Receipt on WhatsApp</a>}
                    <button type="button" onClick={submitReceipt} disabled={uploadingReceipt || !receiptFile} className="flex-1 bg-brand text-white py-3 rounded-full font-medium disabled:opacity-60">
                      {uploadingReceipt ? "Submitting receipt..." : "I Have Made Payment / Submit Receipt"}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-2">
            <div className="border border-border rounded-xl p-5 bg-white sticky top-4">
              <h2 className="font-semibold mb-4">Order Summary</h2>
              {loadingDirect && <p className="text-sm text-zinc-500">Loading product details...</p>}
              {!loadingDirect && !hasItems && (
                <div className="text-sm text-zinc-500 space-y-2">
                  <p>{buyNowMode ? "No Buy Now product was found. Please open a product and click Buy Now." : "Your cart is empty."}</p>
                  <button onClick={() => router.push("/shop")} className="text-brand underline">Go to shop</button>
                </div>
              )}
              <div className="space-y-4">
                {lines.map((item: any) => (
                  <div key={item.key} className="flex gap-3">
                    <img src={(item.image || "/placeholder.svg").startsWith("http") ? item.image : item.image} alt={item.name} className="w-16 h-16 rounded object-cover border border-border bg-muted" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium leading-snug">{item.name}</p>
                      {item.variantLabel && <p className="text-xs text-zinc-500 mt-0.5">{item.variantLabel}</p>}
                      <p className="text-xs text-zinc-500 mt-1">Qty: {item.quantity} × {formatNaira(item.unitPrice)}</p>
                    </div>
                    <div className="text-sm font-medium">{formatNaira(item.unitPrice * item.quantity)}</div>
                  </div>
                ))}
              </div>

              {hasItems && (
                <div className="mt-5 border-t border-border pt-4 space-y-2 text-sm">
                  <div className="flex justify-between"><span className="text-zinc-600">Subtotal</span><span>{formatNaira(subtotal)}</span></div>
                  <div className="flex justify-between"><span className="text-zinc-600">Delivery fee</span><span>{shipping === 0 ? "Free" : formatNaira(shipping)}</span></div>
                  <div className="flex justify-between font-semibold text-base border-t border-border pt-2"><span>Total payable</span><span>{formatNaira(displayTotal)}</span></div>
                  <p className="text-xs text-zinc-500 pt-1">Prices, delivery fee, and total are re-validated by the server when the order is placed.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
