import express from "express";
import {
  createBatch,
  getOperatorBatches,
  getBatchById,
  updateBatch,
  deleteBatch,
} from "./batch.controller.ts";

export const batchRouter = express.Router();

batchRouter.post("/", createBatch);
batchRouter.get("/", getOperatorBatches);
batchRouter.get("/:id", getBatchById);
batchRouter.patch("/:id", updateBatch);
batchRouter.delete("/:id", deleteBatch);
