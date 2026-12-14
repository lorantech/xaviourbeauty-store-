"use client";

import { useEffect, useMemo, useState } from "react";
import AdminLayout from "@/components/AdminLayout";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2, Search, Eye, CheckCircle, XCircle, RefreshCw, ExternalLink, Download, ZoomIn, ZoomOut, RotateCcw, FileText } from "lucide-react";

const statusOptions = ["all", "pending_payment", "paid", "processing", "ready_for_dispatch", "shipped", "delivered", "cancelled", "refunded"];
const paymentStatusOptions = ["all", "pending", "awaiting_verification", "paid", "failed", "refunded"];

const statusColors: Record<string, string> = {
  pending_payment: "bg-gray-100 text-gray-700",
  paid: "bg-emerald-100 text-emerald-700",
  processing: "bg-blue-100 text-blue-700",
  ready_for_dispatch: "bg-purple-100 text-purple-700",
  shipped: "bg-indigo-100 text-indigo-700",
  delivered: "bg-emerald-100 text-emerald-700",
  cancelled: "bg-red-100 text-red-700",
  refunded: "bg-gray-100 text-gray-700",
};

const paymentStatusColors: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  awaiting_verification: "bg-orange-100 text-orange-700",
  paid: "bg-emerald-100 text-emerald-700",
  failed: "bg-red-100 text-red-700",
  refunded: "bg-gray-100 text-gray-700",
};

function money(amount: number) {
  return new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", minimumFractionDigits: 0 }).format(Number(amount || 0));
}

function fmtDate(value?: string | Date) {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString();
}

export default function ClientPage() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState("all");
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [requestReason, setRequestReason] = useState("");
  const [receiptZoom, setReceiptZoom] = useState(1);

  useEffect(() => {
    if (user?.role === "admin") loadOrders();
  }, [user, search, statusFilter, paymentStatusFilter, currentPage]);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const params: any = { page: currentPage, limit: 20 };
      if (search) params.q = search;
      if (statusFilter !== "all") params.fulfilmentStatus = statusFilter;
      if (paymentStatusFilter !== "all") params.paymentStatus = paymentStatusFilter;
      const res = await api.get("/orders/admin/all", { params });
      setOrders(res.data.orders || []);
      setTotalPages(res.data.pages || 1);
    } catch (error) {
      console.error("Failed to load orders:", error);
    } finally {
      setLoading(false);
    }
  };

  const openOrder = async (order: any) => {
    setSelectedOrder(order);
    setRejectReason("");
    setRequestReason("");
    setReceiptZoom(1);
    setDetailLoading(true);
    try {
      const res = await api.get(`/orders/${order._id}`);
      setSelectedOrder(res.data.order);
    } catch {
      // keep list item if detail fetch fails
    } finally {
      setDetailLoading(false);
    }
  };

  const updateOrderStatus = async (orderId: string, newStatus: string) => {
    setUpdatingId(orderId);
    try {
      await api.patch(`/orders/admin/${orderId}/status`, { fulfilmentStatus: newStatus });
      await loadOrders();
      if (selectedOrder?._id === orderId) setSelectedOrder((o: any) => ({ ...o, fulfilmentStatus: newStatus }));
    } catch (error: any) {
      alert(error.response?.data?.message || "Failed to update order status");
    } finally {
      setUpdatingId(null);
    }
  };

  const refreshSelected = async (orderId: string) => {
    const res = await api.get(`/orders/${orderId}`);
    setSelectedOrder(res.data.order);
  };

  const approvePayment = async (orderId: string) => {
    if (!confirm("Verify this payment and mark order as paid?")) return;
    setReviewing(true);
    try {
      await api.post(`/payments/bank-transfer/${orderId}/approve`);
      await loadOrders();
      await refreshSelected(orderId);
    } catch (e: any) {
      alert(e.response?.data?.message || "Failed to approve payment");
    } finally {
      setReviewing(false);
    }
  };

  const rejectPayment = async (orderId: string) => {
    const reason = rejectReason.trim();
    if (!reason) return alert("Please provide a rejection reason.");
    setReviewing(true);
    try {
      await api.post(`/payments/bank-transfer/${orderId}/reject`, { reason });
      setRejectReason("");
      await loadOrders();
      await refreshSelected(orderId);
    } catch (e: any) {
      alert(e.response?.data?.message || "Failed to reject payment");
    } finally {
      setReviewing(false);
    }
  };

  const requestNewReceipt = async (orderId: string) => {
    const reason = requestReason.trim() || "Please upload a clearer payment receipt.";
    setReviewing(true);
    try {
      await api.post(`/payments/bank-transfer/${orderId}/request-receipt`, { reason });
      setRequestReason("");
      await loadOrders();
      await refreshSelected(orderId);
      alert("Receipt re-upload requested.");
    } catch (e: any) {
      alert(e.response?.data?.message || "Failed to request new receipt");
    } finally {
      setReviewing(false);
    }
  };

  const downloadReceipt = async (url: string, orderNumber?: string) => {
    try {
      const r = await fetch(url);
      const b = await r.blob();
      const ext = (b.type && b.type.split("/")[1]) || "file";
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b);
      a.download = `receipt-${orderNumber || "order"}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(a.href);
    } catch {
      window.open(url, "_blank");
    }
  };

  const receiptUrl = useMemo(() => selectedOrder?.paymentReceiptUrl || selectedOrder?.bankTransferProof, [selectedOrder]);
  const receiptIsPdf = useMemo(() => /\.pdf($|\?)/i.test(String(receiptUrl || "")), [receiptUrl]);

  if (user?.role !== "admin") return null;

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-serif font-bold text-primary-text">Orders</h1>
            <p className="text-muted-text mt-1">Manage orders and verify manual payments</p>
          </div>
          <button onClick={loadOrders} className="inline-flex items-center gap-2 px-4 py-2 border border-light-border rounded-lg text-sm hover:bg-muted"><RefreshCw className="w-4 h-4" />Refresh</button>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-xl border border-light-border dark:border-gray-700 p-4">
          <div className="flex flex-col sm:flex-row gap-4 mb-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-text" strokeWidth={2} />
              <input type="search" placeholder="Search by order ref, customer, email, phone..." value={search} onChange={(e) => { setCurrentPage(1); setSearch(e.target.value); }} className="pl-10 pr-4 py-2.5 w-full bg-white dark:bg-gray-800 border border-light-border dark:border-gray-700 rounded-lg text-sm text-primary-text placeholder:text-muted-text focus:outline-none focus:ring-2 focus:ring-soft-gold" />
            </div>
            <div className="flex gap-2">
              <select value={statusFilter} onChange={(e) => { setCurrentPage(1); setStatusFilter(e.target.value); }} className="px-4 py-2.5 bg-white dark:bg-gray-800 border border-light-border dark:border-gray-700 rounded-lg text-sm text-primary-text">
                <option value="all">All Fulfilment</option>
                {statusOptions.filter(s => s !== "all").map((s) => <option key={s} value={s}>{s.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase())}</option>)}
              </select>
              <select value={paymentStatusFilter} onChange={(e) => { setCurrentPage(1); setPaymentStatusFilter(e.target.value); }} className="px-4 py-2.5 bg-white dark:bg-gray-800 border border-light-border dark:border-gray-700 rounded-lg text-sm text-primary-text">
                <option value="all">All Payment</option>
                {paymentStatusOptions.filter(s => s !== "all").map((s) => <option key={s} value={s}>{s.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase())}</option>)}
              </select>
            </div>
          </div>

          {loading ? (
            <div className="py-12 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-muted-text" /></div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="text-left text-xs font-medium text-muted-text uppercase border-b border-light-border dark:border-gray-700">
                      <th className="pb-3">Order</th><th className="pb-3">Customer</th><th className="pb-3">Amount</th><th className="pb-3">Payment</th><th className="pb-3">Fulfilment</th><th className="pb-3">Date</th><th className="pb-3"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((order) => (
                      <tr key={order._id} className="border-b border-light-border/50 dark:border-gray-700/50 hover:bg-muted/50">
                        <td className="py-4"><div className="font-mono text-sm text-primary-text">{order.orderNumber}</div><div className="text-xs text-muted-text">{order.paymentMethod === "bank_transfer" ? "Bank transfer" : "Paystack"}</div></td>
                        <td><p className="font-medium text-primary-text">{order.delivery?.name || order.customer?.name || "Guest"}</p><p className="text-xs text-muted-text">{order.delivery?.email || order.customer?.email}</p><p className="text-xs text-muted-text">{order.delivery?.phone}</p></td>
                        <td className="font-semibold text-primary-text">{money(order.total)}</td>
                        <td><span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${paymentStatusColors[order.paymentStatus] || paymentStatusColors.pending}`}>{String(order.paymentStatus).replace(/_/g, " ")}</span></td>
                        <td>
                          <div className="flex items-center gap-1">
                            <select value={order.fulfilmentStatus} onChange={(e) => updateOrderStatus(order._id, e.target.value)} disabled={updatingId === order._id} className={`px-2 py-1 text-xs font-medium rounded-full border ${statusColors[order.fulfilmentStatus] || statusColors.pending_payment}`}>
                              {statusOptions.filter(s => s !== "all").map((s) => <option key={s} value={s}>{s.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase())}</option>)}
                            </select>
                            {updatingId === order._id && <Loader2 className="w-4 h-4 animate-spin text-muted-text" />}
                          </div>
                        </td>
                        <td className="text-sm text-muted-text whitespace-nowrap">{new Date(order.createdAt).toLocaleString()}</td>
                        <td><button onClick={() => openOrder(order)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-muted text-muted-text hover:text-primary-text text-sm" aria-label="View payment details"><Eye className="w-4 h-4" />View Payment Details</button></td>
                      </tr>
                    ))}
                    {orders.length === 0 && <tr><td colSpan={7} className="py-12 text-center text-muted-text">No orders found.</td></tr>}
                  </tbody>
                </table>
              </div>
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 mt-4">
                  <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1} className="px-3 py-1.5 border rounded-lg text-sm disabled:opacity-50">Previous</button>
                  <span className="text-sm text-muted-text">Page {currentPage} of {totalPages}</span>
                  <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} className="px-3 py-1.5 border rounded-lg text-sm disabled:opacity-50">Next</button>
                </div>
              )}
            </>
          )}
        </div>

        {selectedOrder && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setSelectedOrder(null)}>
            <div className="bg-white dark:bg-gray-800 rounded-xl max-w-6xl w-full max-h-[92vh] overflow-y-auto border border-light-border dark:border-gray-700" onClick={(e) => e.stopPropagation()}>
              <div className="p-5 border-b border-light-border dark:border-gray-700 flex items-start justify-between gap-4 sticky top-0 bg-white dark:bg-gray-800 z-10">
                <div>
                  <h2 className="text-xl font-bold text-primary-text">Payment / Order Details — {selectedOrder.orderNumber}</h2>
                  <p className="text-sm text-muted-text">Placed {fmtDate(selectedOrder.createdAt)} {detailLoading ? "· Loading full details..." : ""}</p>
                </div>
                <button onClick={() => setSelectedOrder(null)} className="px-3 py-1.5 border rounded-lg text-sm">Close</button>
              </div>

              <div className="p-5 space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <section className="border rounded-lg p-4 space-y-2 text-sm">
                    <h3 className="font-semibold text-primary-text">Section A — Customer Information</h3>
                    <p><span className="text-muted-text">Full name:</span> {selectedOrder.delivery?.name || selectedOrder.customer?.name || selectedOrder.guestCustomer?.name || "-"}</p>
                    <p><span className="text-muted-text">Phone number:</span> {selectedOrder.delivery?.phone || selectedOrder.guestCustomer?.phone || "-"}</p>
                    <p><span className="text-muted-text">Email:</span> {selectedOrder.delivery?.email || selectedOrder.customer?.email || selectedOrder.guestCustomer?.email || "-"}</p>
                    <p><span className="text-muted-text">Delivery address:</span> {[selectedOrder.delivery?.street, selectedOrder.delivery?.city, selectedOrder.delivery?.state].filter(Boolean).join(", ") || "-"}</p>
                    {selectedOrder.delivery?.instructions && <p><span className="text-muted-text">Delivery instructions:</span> {selectedOrder.delivery.instructions}</p>}
                    <p><span className="text-muted-text">Account type:</span> {selectedOrder.isGuest ? "Guest checkout" : "Registered customer"}</p>
                  </section>

                  <section className="border rounded-lg p-4 space-y-2 text-sm">
                    <h3 className="font-semibold text-primary-text">Section D — Payment Information</h3>
                    <p><span className="text-muted-text">Payment method:</span> {selectedOrder.paymentMethod === "bank_transfer" ? "Manual Bank Transfer" : "Paystack"}</p>
                    <p><span className="text-muted-text">Payment status:</span> <span className={`inline-flex px-2 py-0.5 rounded-full text-xs ${paymentStatusColors[selectedOrder.paymentStatus] || paymentStatusColors.pending}`}>{String(selectedOrder.paymentStatus || "pending").replace(/_/g, " ")}</span></p>
                    <p><span className="text-muted-text">Bank name:</span> {selectedOrder.bankTransferDetails?.bankName || "-"}</p>
                    <p><span className="text-muted-text">Account name:</span> {selectedOrder.bankTransferDetails?.accountName || "-"}</p>
                    <p><span className="text-muted-text">Account number:</span> {selectedOrder.bankTransferDetails?.accountNumber || "-"}</p>
                    <p><span className="text-muted-text">Customer-declared transfer amount:</span> {selectedOrder.declaredAmount ? money(selectedOrder.declaredAmount) : "-"}</p>
                    <p><span className="text-muted-text">Transaction reference / narration:</span> {selectedOrder.paymentReference || selectedOrder.bankTransferDetails?.reference || selectedOrder.orderNumber}</p>
                    <p><span className="text-muted-text">Paid by:</span> {selectedOrder.bankTransferDetails?.paidBy || "-"}</p>
                    <p><span className="text-muted-text">Payment date:</span> {fmtDate(selectedOrder.bankTransferDetails?.paidAt || selectedOrder.paymentReceiptUploadedAt || selectedOrder.paymentVerifiedAt)}</p>
                    {selectedOrder.paymentRejectedReason && <p className="text-red-600"><span className="text-muted-text">Rejection reason:</span> {selectedOrder.paymentRejectedReason}</p>}
                  </section>
                </div>

                <section className="border rounded-lg p-4 space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-semibold text-primary-text">Section B — Products Ordered</h3>
                    <span className="text-xs text-muted-text">{(selectedOrder.items || []).length} item(s)</span>
                  </div>
                  <div className="space-y-4">
                    {(selectedOrder.items || []).map((item: any, idx: number) => {
                      const img = item.image || item.images?.[0] || "/placeholder.svg";
                      const imgSrc = String(img).startsWith("http") ? img : img;
                      const discount = Number(item.discountAmount || 0);
                      return (
                        <div key={idx} className="border border-light-border dark:border-gray-700 rounded-lg p-4">
                          <div className="flex flex-col md:flex-row gap-4">
                            <div className="w-full md:w-40 shrink-0">
                              <img src={imgSrc} alt={item.name || "Product"} className="w-full h-40 object-cover rounded-lg border bg-muted" />
                            </div>
                            <div className="flex-1 min-w-0 space-y-2">
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                  <p className="font-semibold text-primary-text">{item.name || "Product"}</p>
                                  <p className="text-xs text-muted-text">Category: {item.categoryName || "—"}{item.slug ? ` · Slug: ${item.slug}` : ""}</p>
                                </div>
                                {item.slug && (
                                  <a href={`/products/${encodeURIComponent(item.slug)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-brand underline">
                                    View Product Details <ExternalLink className="w-3.5 h-3.5" />
                                  </a>
                                )}
                              </div>

                              <div className="text-sm">
                                <p className="text-muted-text mb-1">Full description</p>
                                <p className="text-primary-text whitespace-pre-line">{item.description || "No description snapshot saved for this order item."}</p>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                                <div>
                                  <p className="text-muted-text mb-1">Selected variant / options</p>
                                  {Array.isArray(item.selectedOptions) && item.selectedOptions.length > 0 ? (
                                    <ul className="list-disc list-inside text-primary-text">
                                      {item.selectedOptions.map((o: any, i: number) => <li key={i}>{o.name}: {o.value}</li>)}
                                    </ul>
                                  ) : (
                                    <p className="text-primary-text">{item.variantLabel || "No variant selected"}</p>
                                  )}
                                </div>
                                <div>
                                  <p className="text-muted-text mb-1">Specifications / features</p>
                                  {Array.isArray(item.specifications) && item.specifications.length > 0 ? (
                                    <ul className="list-disc list-inside text-primary-text">
                                      {item.specifications.map((s: any, i: number) => <li key={i}>{s.key || "Spec"}: {s.value || "-"}</li>)}
                                    </ul>
                                  ) : (
                                    <p className="text-primary-text">No specifications snapshot saved.</p>
                                  )}
                                </div>
                              </div>

                              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-sm pt-2 border-t border-light-border/60 dark:border-gray-700/60">
                                <div><p className="text-muted-text">Quantity</p><p className="font-medium">{Number(item.quantity || 0)}</p></div>
                                <div><p className="text-muted-text">Unit price</p><p className="font-medium">{money(item.unitPrice)}</p></div>
                                <div><p className="text-muted-text">Original unit</p><p className="font-medium">{item.originalUnitPrice ? money(item.originalUnitPrice) : "-"}</p></div>
                                <div><p className="text-muted-text">Discount</p><p className="font-medium">{discount > 0 ? money(discount) : "-"}</p></div>
                                <div><p className="text-muted-text">Item total</p><p className="font-semibold text-brand">{money(item.totalPrice)}</p></div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    {(!selectedOrder.items || selectedOrder.items.length === 0) && <p className="text-sm text-muted-text">No order items found.</p>}
                  </div>
                </section>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <section className="border rounded-lg p-4 space-y-2 text-sm">
                    <h3 className="font-semibold text-primary-text">Section C — Order Summary</h3>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <tbody>
                          <tr className="border-b border-light-border/50"><td className="py-2 text-muted-text">Product(s)</td><td className="py-2 font-medium">{(selectedOrder.items || []).map((i: any) => i.name).filter(Boolean).join(", ") || "-"}</td></tr>
                          <tr className="border-b border-light-border/50"><td className="py-2 text-muted-text">Quantity (total items)</td><td className="py-2 font-medium">{(selectedOrder.items || []).reduce((a: number, i: any) => a + Number(i.quantity || 0), 0)}</td></tr>
                          <tr className="border-b border-light-border/50"><td className="py-2 text-muted-text">Subtotal</td><td className="py-2 font-medium">{money(selectedOrder.subtotal)}</td></tr>
                          <tr className="border-b border-light-border/50"><td className="py-2 text-muted-text">Discount</td><td className="py-2 font-medium">-{money(selectedOrder.discount)}</td></tr>
                          <tr className="border-b border-light-border/50"><td className="py-2 text-muted-text">Delivery fee</td><td className="py-2 font-medium">{money(selectedOrder.shipping)}</td></tr>
                          <tr className="border-b border-light-border/50"><td className="py-2 text-muted-text">Total paid/expected</td><td className="py-2 font-bold text-brand">{money(selectedOrder.total)}</td></tr>
                          <tr className="border-b border-light-border/50"><td className="py-2 text-muted-text">Payment method</td><td className="py-2 font-medium">{selectedOrder.paymentMethod === "bank_transfer" ? "Manual Bank Transfer" : "Paystack"}</td></tr>
                          <tr><td className="py-2 text-muted-text">Payment status</td><td className="py-2"><span className={`inline-flex px-2 py-0.5 rounded-full text-xs ${paymentStatusColors[selectedOrder.paymentStatus] || paymentStatusColors.pending}`}>{String(selectedOrder.paymentStatus || "pending").replace(/_/g, " ")}</span></td></tr>
                        </tbody>
                      </table>
                    </div>
                  </section>

                  <section className="border rounded-lg p-4 space-y-3">
                    <h3 className="font-semibold text-primary-text">Section E — Uploaded Payment Receipt</h3>
                    {receiptUrl ? (
                      <div className="space-y-3">
                        <div className="flex flex-wrap gap-2">
                          <a href={receiptUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 px-3 py-2 border rounded-lg text-sm hover:bg-muted"><ExternalLink className="w-4 h-4" />Open original receipt</a>
                          <button onClick={() => downloadReceipt(receiptUrl, selectedOrder.orderNumber)} className="inline-flex items-center gap-2 px-3 py-2 border rounded-lg text-sm hover:bg-muted"><Download className="w-4 h-4" />Download receipt</button>
                          {!receiptIsPdf && (
                            <>
                              <button onClick={() => setReceiptZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))} className="inline-flex items-center gap-2 px-3 py-2 border rounded-lg text-sm hover:bg-muted"><ZoomIn className="w-4 h-4" />Zoom in</button>
                              <button onClick={() => setReceiptZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))} className="inline-flex items-center gap-2 px-3 py-2 border rounded-lg text-sm hover:bg-muted"><ZoomOut className="w-4 h-4" />Zoom out</button>
                              <button onClick={() => setReceiptZoom(1)} className="inline-flex items-center gap-2 px-3 py-2 border rounded-lg text-sm hover:bg-muted"><RotateCcw className="w-4 h-4" />Reset</button>
                            </>
                          )}
                        </div>

                        {receiptIsPdf ? (
                          <div className="border rounded-lg bg-muted/30 p-4 space-y-3">
                            <div className="flex items-center gap-2 text-sm text-primary-text"><FileText className="w-5 h-5" />PDF receipt uploaded</div>
                            <iframe src={receiptUrl} title="Payment receipt PDF" className="w-full h-96 rounded border bg-white" />
                          </div>
                        ) : (
                          <div className="border rounded-lg bg-muted/20 p-2 overflow-auto max-h-[28rem]">
                            <img src={receiptUrl} alt="Payment receipt" style={{ transform: `scale(${receiptZoom})`, transformOrigin: "top left" }} className="max-w-none rounded border bg-white transition-transform" />
                          </div>
                        )}
                        <p className="text-xs text-muted-text">Receipt URL: <a className="underline break-all" href={receiptUrl} target="_blank" rel="noreferrer">{receiptUrl}</a></p>
                      </div>
                    ) : (
                      <p className="text-sm text-muted-text">No receipt uploaded yet.</p>
                    )}
                  </section>
                </div>

                <section className="border rounded-lg p-4 space-y-4">
                  <h3 className="font-semibold text-primary-text">Section F — Admin Actions</h3>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <p className="text-sm font-medium text-primary-text">Fulfilment status</p>
                      <div className="flex items-center gap-2">
                        <select value={selectedOrder.fulfilmentStatus} onChange={(e) => updateOrderStatus(selectedOrder._id, e.target.value)} disabled={updatingId === selectedOrder._id} className={`px-3 py-2 text-sm font-medium rounded-lg border ${statusColors[selectedOrder.fulfilmentStatus] || statusColors.pending_payment}`}>
                          {statusOptions.filter(s => s !== "all").map((s) => <option key={s} value={s}>{s.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase())}</option>)}
                        </select>
                        {updatingId === selectedOrder._id && <Loader2 className="w-4 h-4 animate-spin text-muted-text" />}
                      </div>
                    </div>

                    <div className="space-y-2 text-sm">
                      <p className="font-medium text-primary-text">Payment verification</p>
                      {selectedOrder.paymentMethod !== "bank_transfer" && <p className="text-muted-text">This order was paid via Paystack. Manual receipt approval controls apply to bank transfer orders.</p>}
                      {selectedOrder.paymentMethod === "bank_transfer" && selectedOrder.paymentStatus === "paid" && <p className="text-emerald-700">Payment already verified.</p>}
                    </div>
                  </div>

                  {selectedOrder.paymentMethod === "bank_transfer" && selectedOrder.paymentStatus !== "paid" && (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                      <div className="border rounded-lg p-3 space-y-2">
                        <p className="text-sm font-medium">Approve payment</p>
                        <p className="text-xs text-muted-text">Marks payment as paid and confirms the order for processing.</p>
                        <button onClick={() => approvePayment(selectedOrder._id)} disabled={reviewing} className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg disabled:opacity-60"><CheckCircle className="w-4 h-4" />Approve payment</button>
                      </div>
                      <div className="border rounded-lg p-3 space-y-2">
                        <p className="text-sm font-medium">Reject payment</p>
                        <textarea value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Reason for rejection (required)" className="w-full px-3 py-2 border rounded-lg text-sm min-h-20" />
                        <button onClick={() => rejectPayment(selectedOrder._id)} disabled={reviewing} className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg disabled:opacity-60"><XCircle className="w-4 h-4" />Reject payment</button>
                      </div>
                      <div className="border rounded-lg p-3 space-y-2">
                        <p className="text-sm font-medium">Request new receipt</p>
                        <textarea value={requestReason} onChange={(e) => setRequestReason(e.target.value)} placeholder="Message/reason (optional)" className="w-full px-3 py-2 border rounded-lg text-sm min-h-20" />
                        <button onClick={() => requestNewReceipt(selectedOrder._id)} disabled={reviewing} className="inline-flex items-center gap-2 px-4 py-2 border border-amber-500 text-amber-700 rounded-lg disabled:opacity-60 hover:bg-amber-50"><RefreshCw className="w-4 h-4" />Request new receipt</button>
                      </div>
                    </div>
                  )}
                </section>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
