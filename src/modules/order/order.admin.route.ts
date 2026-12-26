import express from "express";
import { verifyAdmin } from "../../middleware/auth.ts";
import { getAdminOrders, updateAdminOrderStatus, getAdminStats } from "./order.controller.ts";
import { getAdminBatches } from "../batch/batch.controller.ts";

export const adminOrderRouter = express.Router();

adminOrderRouter.get("/stats", verifyAdmin, getAdminStats);
adminOrderRouter.get("/orders", verifyAdmin, getAdminOrders);
adminOrderRouter.patch("/orders/:id/status", verifyAdmin, updateAdminOrderStatus);
adminOrderRouter.get("/batches", verifyAdmin, getAdminBatches);
