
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