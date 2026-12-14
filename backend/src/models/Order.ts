import { Schema, model, Document, Types } from "mongoose";

export interface IOrderItem {
  product: Types.ObjectId;
  name: string;
  slug?: string;
  image?: string;
  images?: string[];
  description?: string;
  categoryName?: string;
  specifications?: { key: string; value: string }[];
  quantity: number;
  unitPrice: number;
  originalUnitPrice?: number;
  discountAmount?: number;
  totalPrice: number;
  selectedOptions?: { name: string; value: string }[];
  variantLabel?: string;
}

export interface IOrder extends Document {
  orderNumber: string;
  customer?: Types.ObjectId;
  isGuest: boolean;
  guestCustomer?: {
    name: string;
    email: string;
    phone: string;
  };
  orderAccessToken?: string;
  items: IOrderItem[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  currency: string;
  paymentStatus: "pending" | "paid" | "failed" | "refunded" | "awaiting_verification";
  fulfilmentStatus: "pending_payment" | "paid" | "processing" | "ready_for_dispatch" | "shipped" | "delivered" | "cancelled" | "refund_requested" | "refunded";
  delivery: {
    name: string;
    email: string;
    phone: string;
    street: string;
    city: string;
    state: string;
    instructions?: string;
    method?: string;
  };
  paymentReference?: string;
  trackingNumber?: string;
  coupon?: Types.ObjectId;
  paymentMethod?: "paystack" | "bank_transfer";
  bankTransferProof?: string;
  bankTransferDetails?: {
    bankName: string;
    accountName: string;
    accountNumber: string;
    reference: string;
    paidBy?: string;
    paidAt?: Date;
    note?: string;
  };
  declaredAmount?: number;
  paymentReceiptUrl?: string;
  paymentReceiptUploadedAt?: Date;
  paymentVerifiedAt?: Date;
  paymentVerifiedBy?: Types.ObjectId;
  paymentRejectedReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const orderSchema = new Schema<IOrder>(
  {
    orderNumber: { type: String, required: true, unique: true },
    customer: { type: Schema.Types.ObjectId, ref: "User" },
    isGuest: { type: Boolean, default: false },
    guestCustomer: {
      name: String,
      email: String,
      phone: String,
    },
    orderAccessToken: { type: String, index: true },
    items: [
      {
        product: { type: Schema.Types.ObjectId, ref: "Product" },
        name: String,
        slug: String,
        image: String,
        images: [String],
        description: String,
        categoryName: String,
        specifications: [{ key: String, value: String }],
        quantity: Number,
        unitPrice: Number,
        originalUnitPrice: Number,
        discountAmount: Number,
        totalPrice: Number,
        selectedOptions: [{ name: String, value: String }],
        variantLabel: String,
      },
    ],
    subtotal: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    shipping: { type: Number, default: 0 },
    total: { type: Number, required: true },
    currency: { type: String, default: "NGN" },
    paymentStatus: { type: String, enum: ["pending", "paid", "failed", "refunded", "awaiting_verification"], default: "pending" },
    fulfilmentStatus: { type: String, enum: ["pending_payment", "paid", "processing", "ready_for_dispatch", "shipped", "delivered", "cancelled", "refund_requested", "refunded"], default: "pending_payment" },
    delivery: {
      name: String,
      email: String,
      phone: String,
      street: String,
      city: String,
      state: String,
      instructions: String,
      method: String,
    },
    paymentReference: String,
    paymentMethod: { type: String, enum: ["paystack", "bank_transfer"], default: "paystack" },
    bankTransferProof: String,
    bankTransferDetails: {
      bankName: String,
      accountName: String,
      accountNumber: String,
      reference: String,
      paidBy: String,
      paidAt: Date,
      note: String,
    },
    declaredAmount: Number,
    paymentReceiptUrl: String,
    paymentReceiptUploadedAt: Date,
    paymentVerifiedAt: Date,
    paymentVerifiedBy: { type: Schema.Types.ObjectId, ref: "User" },
    paymentRejectedReason: String,
    trackingNumber: String,
    coupon: { type: Schema.Types.ObjectId, ref: "Coupon" },
  },
  { timestamps: true }
);

export const Order = model<IOrder>("Order", orderSchema);
