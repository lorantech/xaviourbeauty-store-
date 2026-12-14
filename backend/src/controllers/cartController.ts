import { Request, Response } from "express";
import { Cart } from "../models/Cart";
import { Product } from "../models/Product";
import { AppError } from "../middleware/errorHandler";

function getSessionId(req: Request): string {
  return (req.cookies?.cartSession as string) || (req.headers["x-cart-session"] as string) || "";
}

function setSessionCookie(req: any, res: Response, sessionId: string) {
  if (!sessionId || req.user) return;
  res.cookie("cartSession", sessionId, {
    httpOnly: true,
    sameSite: "none",
    secure: true,
    maxAge: 1000 * 60 * 60 * 24 * 30,
    path: "/",
  });
}

function normalizeSelectedOptions(input: any, product: any) {
  const variants = Array.isArray(product?.variants) ? product.variants : [];
  if (variants.length === 0) return { selectedOptions: [] as { name: string; value: string }[], variantLabel: "" };

  const raw = Array.isArray(input) ? input : [];
  const selected: { name: string; value: string }[] = [];
  for (const variant of variants) {
    const name = String(variant?.name || "").trim();
    const options = Array.isArray(variant?.options) ? variant.options.map((o: any) => String(o).trim()).filter(Boolean) : [];
    if (!name || options.length === 0) continue;
    const match = raw.find((s: any) => String(s?.name || "").trim().toLowerCase() === name.toLowerCase());
    const value = String(match?.value || "").trim();
    if (!value) throw new AppError(`Please select ${name}`, 400);
    if (!options.includes(value)) throw new AppError(`Invalid option for ${name}`, 400);
    selected.push({ name, value });
  }
  return { selectedOptions: selected, variantLabel: selected.map((s) => `${s.name}: ${s.value}`).join(", ") };
}

function sameOptions(a: any[] = [], b: any[] = []) {
  if (a.length !== b.length) return false;
  const norm = (arr: any[]) => [...arr].map((x) => ({ name: String(x?.name || ""), value: String(x?.value || "") })).sort((x, y) => x.name.localeCompare(y.name) || x.value.localeCompare(y.value));
  const aa = norm(a);
  const bb = norm(b);
  return aa.every((x, i) => x.name === bb[i].name && x.value === bb[i].value);
}

export const getCart = async (req: any, res: Response) => {
  const sessionId = getSessionId(req);
  const filter = req.user ? { user: req.user._id } : { sessionId };
  let cart = await Cart.findOne(filter).populate("items.product");
  if (!cart) cart = await Cart.create({ ...(req.user ? { user: req.user._id } : { sessionId }), items: [] });
  setSessionCookie(req, res, sessionId);
  res.json({ cart });
};

export const addItem = async (req: any, res: Response) => {
  const { productId, quantity = 1, selectedOptions: rawOptions } = req.body;
  const qty = Math.max(1, Number(quantity) || 1);
  const product = await Product.findById(productId);
  if (!product || product.status !== "published" || (product as any).isDeleted) throw new AppError("Product not available", 404);
  if (product.stockQuantity < qty) throw new AppError("Insufficient stock", 400);
  const { selectedOptions, variantLabel } = normalizeSelectedOptions(rawOptions, product);
  const sessionId = getSessionId(req);
  const filter = req.user ? { user: req.user._id } : { sessionId };
  let cart = await Cart.findOne(filter);
  if (!cart) cart = await Cart.create({ ...filter, items: [] });
  const existing = cart.items.find((i: any) => i.product.toString() === productId && sameOptions(i.selectedOptions || [], selectedOptions));
  if (existing) {
    const nextQty = Number(existing.quantity || 0) + qty;
    if (product.stockQuantity < nextQty) throw new AppError("Insufficient stock", 400);
    existing.quantity = nextQty;
    existing.priceSnapshot = product.price;
    existing.selectedOptions = selectedOptions as any;
    existing.variantLabel = variantLabel;
  } else {
    cart.items.push({ product: product._id, quantity: qty, priceSnapshot: product.price, selectedOptions, variantLabel } as any);
  }
  await cart.save();
  await cart.populate("items.product");
  setSessionCookie(req, res, sessionId);
  res.json({ cart });
};

export const updateItem = async (req: any, res: Response) => {
  const { quantity } = req.body;
  const sessionId = getSessionId(req);
  const filter = req.user ? { user: req.user._id } : { sessionId };
  const cart = await Cart.findOne(filter);
  if (!cart) throw new AppError("Cart not found", 404);
  const item = (cart.items as any).id(req.params.itemId);
  if (!item) throw new AppError("Item not found", 404);
  if (quantity <= 0) {
    item.deleteOne();
  } else {
    const product = await Product.findById(item.product);
    if (!product || (product as any).isDeleted) throw new AppError("Product not available", 404);
    if (product.stockQuantity < quantity) throw new AppError("Insufficient stock", 400);
    item.quantity = quantity;
    item.priceSnapshot = product.price;
  }
  await cart.save();
  await cart.populate("items.product");
  setSessionCookie(req, res, sessionId);
  res.json({ cart });
};

export const removeItem = async (req: any, res: Response) => {
  const sessionId = getSessionId(req);
  const filter = req.user ? { user: req.user._id } : { sessionId };
  const cart = await Cart.findOne(filter);
  if (!cart) throw new AppError("Cart not found", 404);
  const item = (cart.items as any).id(req.params.itemId);
  if (item) item.deleteOne();
  await cart.save();
  await cart.populate("items.product");
  setSessionCookie(req, res, sessionId);
  res.json({ cart });
};
