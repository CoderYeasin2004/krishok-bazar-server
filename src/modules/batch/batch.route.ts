import express from "express";
import { verifyOperator } from "../../middleware/auth.ts";
import {
  createBatch,
  getOperatorBatches,
  getPublicBatches,
  getPublicBatchById,
  getBatchById,
  updateBatch,
  updateBatchStatus,
  getBatchOrders,
  deleteBatch,
} from "./batch.controller.ts";

export const batchRouter = express.Router();

batchRouter.get("/public", getPublicBatches);
batchRouter.get("/public/:id", getPublicBatchById);
batchRouter.post("/", verifyOperator, createBatch);
batchRouter.get("/", verifyOperator, getOperatorBatches);
batchRouter.get("/:id", verifyOperator, getBatchById);
batchRouter.get("/:id/orders", verifyOperator, getBatchOrders);
batchRouter.patch("/:id", verifyOperator, updateBatch);
batchRouter.patch("/:id/status", verifyOperator, updateBatchStatus);
batchRouter.delete("/:id", verifyOperator, deleteBatch);
