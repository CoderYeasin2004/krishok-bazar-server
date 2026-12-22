import express from "express";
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
cropRouter.post("/", createCrop);
cropRouter.patch("/:id", updateCrop);
cropRouter.patch("/:id/status", updateCropStatus);
cropRouter.delete("/:id", deleteCrop);
