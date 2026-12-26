
import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

export interface Payment {
  _id?: ObjectId;
  orderId: ObjectId;
  batchId: ObjectId;
  tranId: string;
  valId?: string;
  amount: number;
  currency: "BDT";
  status: "VALID" | "FAILED" | "CANCELLED";
  cardType?: string;
  buyerEmail: string;
  operatorEmail: string;
  cropName: string;
  createdAt: Date;
}

export const paymentCollection = db.collection<Payment>("payments");

// One record per transaction outcome.
paymentCollection.createIndex(
  { tranId: 1, status: 1 },
  { unique: true, name: "unique_payment_transaction_status" }
).catch((error) => {
  console.error("Payment unique index error:", error);
});

paymentCollection.createIndex({ buyerEmail: 1 }).catch(console.error);
paymentCollection.createIndex({ orderId: 1 }).catch(console.error);
