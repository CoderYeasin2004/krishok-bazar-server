import type { Request, Response } from "express";
import { ObjectId } from "mongodb";
import {
  CROP_CATEGORIES,
  type CropCategory,
  type NewCrop,
} from "./crop.model.ts";
import * as cropService from "./crop.service.ts";

const isCropCategory = (value: unknown): value is CropCategory =>
  typeof value === "string" &&
  CROP_CATEGORIES.includes(value as CropCategory);

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

const parseCropId = (rawId: unknown): ObjectId | null => {
  const id = String(rawId ?? "").trim();

  if (!/^[0-9a-fA-F]{24}$/.test(id)) {
    return null;
  }

  return new ObjectId(id);
};

const validateStringFields = (
  body: Record<string, unknown>,
  fields: readonly ("name" | "image" | "season" | "description")[]
): string | null => {
  for (const field of fields) {
    if (!isNonEmptyString(body[field])) {
      return `${field} is required and must be a non-empty string.`;
    }
  }

  return null;
};

const getAllCrops = async (req: Request, res: Response) => {
  try {
    const crops = await cropService.loadAllCropData();

    res.status(200).send({
      success: true,
      data: crops,
    });
  } catch (error) {
    res.status(500).send({
      success: false,
      message: "Failed to fetch crops",
    });
  }
};

const getCropById = async (req: Request, res: Response) => {
  try {
    const id = parseCropId(req.params.id);

    if (!id) {
      return res.status(400).send({
        success: false,
        message: "Invalid crop id.",
      });
    }

    const crop = await cropService.findCropById(id);

    if (!crop) {
      return res.status(404).send({
        success: false,
        message: "Crop not found",
      });
    }

    return res.status(200).send({
      success: true,
      data: crop,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Failed to fetch crop",
    });
  }
};

const createCrop = async (req: Request, res: Response) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const stringError = validateStringFields(body, [
      "name",
      "image",
      "season",
      "description",
    ]);

    if (stringError) {
      return res.status(400).send({
        success: false,
        message: stringError,
      });
    }

    if (!isCropCategory(body.category)) {
      return res.status(400).send({
        success: false,
        message: `Invalid category. Allowed categories: ${CROP_CATEGORIES.join(", ")}.`,
      });
    }

    const newCrop: NewCrop = {
      name: (body.name as string).trim(),
      category: body.category,
      image: (body.image as string).trim(),
      season: (body.season as string).trim(),
      description: (body.description as string).trim(),
      isActive: true,
    };

    const crop = await cropService.createCrop(newCrop);

    return res.status(201).send({
      success: true,
      message: "Crop created successfully",
      data: crop,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Failed to create crop",
    });
  }
};

const updateCrop = async (req: Request, res: Response) => {
  try {
    const id = parseCropId(req.params.id);

    if (!id) {
      return res.status(400).send({
        success: false,
        message: "Invalid crop id.",
      });
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const updates: Partial<NewCrop> = {};

    if (body.name !== undefined) {
      if (!isNonEmptyString(body.name)) {
        return res.status(400).send({
          success: false,
          message: "name must be a non-empty string.",
        });
      }
      updates.name = body.name.trim();
    }

    if (body.category !== undefined) {
      if (!isCropCategory(body.category)) {
        return res.status(400).send({
          success: false,
          message: `Invalid category. Allowed categories: ${CROP_CATEGORIES.join(", ")}.`,
        });
      }
      updates.category = body.category;
    }

    if (body.image !== undefined) {
      if (!isNonEmptyString(body.image)) {
        return res.status(400).send({
          success: false,
          message: "image must be a non-empty string.",
        });
      }
      updates.image = body.image.trim();
    }

    if (body.season !== undefined) {
      if (!isNonEmptyString(body.season)) {
        return res.status(400).send({
          success: false,
          message: "season must be a non-empty string.",
        });
      }
      updates.season = body.season.trim();
    }

    if (body.description !== undefined) {
      if (!isNonEmptyString(body.description)) {
        return res.status(400).send({
          success: false,
          message: "description must be a non-empty string.",
        });
      }
      updates.description = body.description.trim();
    }

    if (body.isActive !== undefined) {
      if (typeof body.isActive !== "boolean") {
        return res.status(400).send({
          success: false,
          message: "isActive must be a boolean.",
        });
      }
      updates.isActive = body.isActive;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).send({
        success: false,
        message: "No valid fields provided for update.",
      });
    }

    const crop = await cropService.updateCrop(id, updates);

    if (!crop) {
      return res.status(404).send({
        success: false,
        message: "Crop not found",
      });
    }

    return res.status(200).send({
      success: true,
      message: "Crop updated successfully",
      data: crop,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Failed to update crop",
    });
  }
};

const updateCropStatus = async (req: Request, res: Response) => {
  try {
    const id = parseCropId(req.params.id);

    if (!id) {
      return res.status(400).send({
        success: false,
        message: "Invalid crop id.",
      });
    }

    const isActive = req.body?.isActive;

    if (typeof isActive !== "boolean") {
      return res.status(400).send({
        success: false,
        message: "isActive must be a boolean.",
      });
    }

    const crop = await cropService.updateCropStatus(id, isActive);

    if (!crop) {
      return res.status(404).send({
        success: false,
        message: "Crop not found",
      });
    }

    return res.status(200).send({
      success: true,
      message: `Crop ${isActive ? "activated" : "deactivated"} successfully`,
      data: crop,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Failed to update crop status",
    });
  }
};

const deleteCrop = async (req: Request, res: Response) => {
  try {
    const id = parseCropId(req.params.id);

    if (!id) {
      return res.status(400).send({
        success: false,
        message: "Invalid crop id.",
      });
    }

    const result = await cropService.deleteCrop(id);

    if (result.status === "not_found") {
      return res.status(404).send({
        success: false,
        message: "Crop not found",
      });
    }

    if (result.status === "in_use") {
      return res.status(409).send({
        success: false,
        message: "Cannot delete crop because it is used by one or more batches.",
      });
    }

    return res.status(200).send({
      success: true,
      message: "Crop deleted successfully",
      data: result.crop,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Failed to delete crop",
    });
  }
};

export {
  getAllCrops,
  getCropById,
  createCrop,
  updateCrop,
  updateCropStatus,
  deleteCrop,
};
