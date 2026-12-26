
import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";
import type { CropCategory } from "../crop/crop.model.ts";

export const BATCH_STATUSES = [
  "open",
  "dispatched",
  "delivered",
  "cancelled",
  "closed",
  "sold_out",
] as const;

export type BatchStatus = (typeof BATCH_STATUSES)[number];

export const BATCH_STATUS_TRANSITIONS: Record<
  BatchStatus,
  readonly BatchStatus[]
> = {
  open: ["dispatched", "cancelled"],
  dispatched: ["delivered"],
  delivered: [],
  cancelled: [],
  closed: [],
  sold_out: [],
};

export interface Batch {
  _id?: ObjectId;
  cropId: ObjectId;
  cropName: string;
  category: CropCategory;
  operatorId: ObjectId | string;
  operatorName: string;
  operatorEmail: string;
  farmName: string;
  district: string;
  totalKg: number;
  availableKg: number;
  pricePerKg: number;
  minOrderKg: number;
  deliveryCharge: number;
  harvestDate: Date;
  status: BatchStatus;
  createdAt: Date;
  updatedAt?: Date;
}

export type NewBatch = Omit<Batch, "_id" | "createdAt" | "updatedAt">;

export const batchCollection = db.collection<Batch>("batches");
