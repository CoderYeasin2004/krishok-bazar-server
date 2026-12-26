
import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "dispatched",
  "delivered",
  "failed",
  "cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = [
  "unpaid",
  "paid",
  "refund_pending",
] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export interface Order {
  _id?: ObjectId;
  batchId: ObjectId;
  batchTitle: string;
  cropName: string;
  image?: string | null;
  harvestDate?: Date | null;
  operatorEmail: string;
  farmName: string;
  buyerId: ObjectId | string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  deliveryAddress: string;
  deliveryDistrict: string;
  quantityKg: number;
  pricePerKg: number;
  deliveryCharge: number;
  totalAmount: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  tranId: string;
  valId?: string;
  createdAt: Date;
  updatedAt?: Date;
}

export type NewOrder = Omit<Order, "_id" | "createdAt" | "updatedAt">;

export const orderCollection = db.collection<Order>("orders");

orderCollection.createIndex(
  { tranId: 1 },
  { unique: true, name: "unique_order_tran_id" }
).catch((error) => {
  console.error("Order tranId index error:", error);
});

orderCollection.createIndex({ buyerId: 1 }).catch(console.error);
orderCollection.createIndex({ batchId: 1 }).catch(console.error);
