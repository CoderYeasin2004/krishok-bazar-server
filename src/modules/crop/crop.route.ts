import express from "express";
import { verifyAdmin } from "../../middleware/auth.ts";
import {
  getAllCrops,
  getCropById,
  createCrop,
  updateCrop,
  updateCropStatus,
  deleteCrop,
} from "./crop.controller.ts";

export const cropRouter = express.Router();

cropRouter.get("/", getAllCrops);
cropRouter.get("/:id", getCropById);
cropRouter.post("/", verifyAdmin, createCrop);
cropRouter.patch("/:id", verifyAdmin, updateCrop);
cropRouter.patch("/:id/status", verifyAdmin, updateCropStatus);
cropRouter.delete("/:id", verifyAdmin, deleteCrop);
