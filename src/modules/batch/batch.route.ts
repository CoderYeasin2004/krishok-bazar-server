import express from "express";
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

batchRouter.post("/", createBatch);
batchRouter.get("/", getOperatorBatches);
batchRouter.get("/public", getPublicBatches);
batchRouter.get("/public/:id", getPublicBatchById);
batchRouter.get("/:id", getBatchById);
batchRouter.get("/:id/orders", getBatchOrders);
batchRouter.patch("/:id", updateBatch);
batchRouter.patch("/:id/status", updateBatchStatus);
batchRouter.delete("/:id", deleteBatch);
