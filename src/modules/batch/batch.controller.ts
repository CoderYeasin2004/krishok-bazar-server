import type { Request, Response } from "express";
import { ObjectId, type WithId } from "mongodb";
import type { User } from "../user/user.model.ts";
import type { NewBatch } from "./batch.model.ts";
import * as batchService from "./batch.service.ts";

// Authentication middleware (handled separately) is expected to populate
// req.user with the authenticated user's identifier.
type AuthenticatedRequest = Request & {
  user?: {
    id?: unknown;
    _id?: unknown;
    userId?: unknown;
  };
};

const parseObjectId = (rawId: unknown): ObjectId | null => {
  const id = String(rawId ?? "").trim();

  if (!/^[0-9a-fA-F]{24}$/.test(id)) {
    return null;
  }

  return new ObjectId(id);
};

const getAuthenticatedUserId = (req: Request): string | null => {
  const authReq = req as AuthenticatedRequest;
  const user = authReq.user;

  if (!user) {
    return null;
  }

  const rawId = user.id ?? user._id ?? user.userId;

  if (typeof rawId !== "string") {
    return null;
  }

  const id = rawId.trim();

  return id.length > 0 ? id : null;
};

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

const isPositiveFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value > 0;

const parseDate = (value: unknown): Date | null => {
  if (typeof value !== "string" && !(value instanceof Date)) {
    return null;
  }

  const date = value instanceof Date ? value : new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
};

const requireVerifiedOperator = async (
  req: Request,
  res: Response
): Promise<WithId<User> | null> => {
  const userId = getAuthenticatedUserId(req);

  if (!userId) {
    res.status(401).send({
      success: false,
      message: "Authentication required.",
    });
    return null;
  }

  const operator = await batchService.findOperatorById(userId);

  if (!operator) {
    res.status(401).send({
      success: false,
      message: "Authenticated user not found.",
    });
    return null;
  }

  if (operator.role !== "operator") {
    res.status(403).send({
      success: false,
      message: "Only operators can manage batches.",
    });
    return null;
  }

  if (!operator.isVerified) {
    res.status(403).send({
      success: false,
      message: "Only verified operators can manage batches.",
    });
    return null;
  }

  return operator;
};

const createBatch = async (req: Request, res: Response) => {
  try {
    const operator = await requireVerifiedOperator(req, res);

    if (!operator) {
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const cropId = parseObjectId(body.cropId);

    if (!cropId) {
      return res.status(400).send({
        success: false,
        message: "Invalid crop id.",
      });
    }

    if (!isPositiveFiniteNumber(body.totalKg)) {
      return res.status(400).send({
        success: false,
        message: "totalKg is required and must be a positive number.",
      });
    }

    if (!isPositiveFiniteNumber(body.pricePerKg)) {
      return res.status(400).send({
        success: false,
        message: "pricePerKg is required and must be a positive number.",
      });
    }

    const harvestDate = parseDate(body.harvestDate);

    if (!harvestDate) {
      return res.status(400).send({
        success: false,
        message: "harvestDate is required and must be a valid date.",
      });
    }

    const crop = await batchService.findCropById(cropId);

    if (!crop) {
      return res.status(404).send({
        success: false,
        message: "Crop not found",
      });
    }

    if (!crop.isActive) {
      return res.status(400).send({
        success: false,
        message: "Only active crops can be selected for a batch.",
      });
    }

    // Derived fields are always sourced from server-side data.
    const newBatch: NewBatch = {
      cropId,
      cropName: crop.name,
      category: crop.category,
      operatorId: operator._id,
      operatorName: operator.name,
      operatorEmail: operator.email,
      farmName: operator.farmName ?? "",
      totalKg: body.totalKg,
      availableKg: body.totalKg,
      pricePerKg: body.pricePerKg,
      harvestDate,
      status: "open",
    };

    const batch = await batchService.createBatch(newBatch);

    return res.status(201).send({
      success: true,
      message: "Batch created successfully",
      data: batch,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Failed to create batch",
    });
  }
};

const getOperatorBatches = async (req: Request, res: Response) => {
  try {
    const operator = await requireVerifiedOperator(req, res);

    if (!operator) {
      return;
    }

    const operatorIds = batchService.getOperatorIdCandidates(operator);
    const batches = await batchService.findBatchesByOperator(operatorIds);

    return res.status(200).send({
      success: true,
      data: batches,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Failed to fetch batches",
    });
  }
};

const getBatchById = async (req: Request, res: Response) => {
  try {
    const operator = await requireVerifiedOperator(req, res);

    if (!operator) {
      return;
    }

    const id = parseObjectId(req.params.id);

    if (!id) {
      return res.status(400).send({
        success: false,
        message: "Invalid batch id.",
      });
    }

    const operatorIds = batchService.getOperatorIdCandidates(operator);
    const batch = await batchService.findBatchByIdAndOperator(
      id,
      operatorIds
    );

    if (!batch) {
      return res.status(404).send({
        success: false,
        message: "Batch not found",
      });
    }

    return res.status(200).send({
      success: true,
      data: batch,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Failed to fetch batch",
    });
  }
};

const updateBatch = async (req: Request, res: Response) => {
  try {
    const operator = await requireVerifiedOperator(req, res);

    if (!operator) {
      return;
    }

    const id = parseObjectId(req.params.id);

    if (!id) {
      return res.status(400).send({
        success: false,
        message: "Invalid batch id.",
      });
    }

    const operatorIds = batchService.getOperatorIdCandidates(operator);
    const existing = await batchService.findBatchByIdAndOperator(
      id,
      operatorIds
    );

    if (!existing) {
      return res.status(404).send({
        success: false,
        message: "Batch not found",
      });
    }

    if (existing.status !== "open") {
      return res.status(409).send({
        success: false,
        message: "Only open batches can be edited.",
      });
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const updates: batchService.BatchUpdate = {};

    // availableKg, cropName, category, operator info and status are ignored
    // when supplied by clients; only whitelisted fields below are accepted.
    if (body.cropId !== undefined) {
      const cropId = parseObjectId(body.cropId);

      if (!cropId) {
        return res.status(400).send({
          success: false,
          message: "Invalid crop id.",
        });
      }

      const crop = await batchService.findCropById(cropId);

      if (!crop) {
        return res.status(404).send({
          success: false,
          message: "Crop not found",
        });
      }

      if (!crop.isActive) {
        return res.status(400).send({
          success: false,
          message: "Only active crops can be selected for a batch.",
        });
      }

      updates.cropId = cropId;
      updates.cropName = crop.name;
      updates.category = crop.category;
    }

    if (body.totalKg !== undefined) {
      if (!isPositiveFiniteNumber(body.totalKg)) {
        return res.status(400).send({
          success: false,
          message: "totalKg must be a positive number.",
        });
      }

      const soldKg = Math.max(0, existing.totalKg - existing.availableKg);

      if (body.totalKg < soldKg) {
        return res.status(400).send({
          success: false,
          message: `totalKg cannot be lower than the quantity already sold (${soldKg} kg).`,
        });
      }

      updates.totalKg = body.totalKg;
      updates.availableKg = body.totalKg - soldKg;
    }

    if (body.pricePerKg !== undefined) {
      if (!isPositiveFiniteNumber(body.pricePerKg)) {
        return res.status(400).send({
          success: false,
          message: "pricePerKg must be a positive number.",
        });
      }

      updates.pricePerKg = body.pricePerKg;
    }

    if (body.harvestDate !== undefined) {
      const harvestDate = parseDate(body.harvestDate);

      if (!harvestDate) {
        return res.status(400).send({
          success: false,
          message: "harvestDate must be a valid date.",
        });
      }

      updates.harvestDate = harvestDate;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).send({
        success: false,
        message: "No valid fields provided for update.",
      });
    }

    const batch = await batchService.updateBatch(id, updates);

    if (!batch) {
      return res.status(404).send({
        success: false,
        message: "Batch not found",
      });
    }

    return res.status(200).send({
      success: true,
      message: "Batch updated successfully",
      data: batch,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Failed to update batch",
    });
  }
};

const deleteBatch = async (req: Request, res: Response) => {
  try {
    const operator = await requireVerifiedOperator(req, res);

    if (!operator) {
      return;
    }

    const id = parseObjectId(req.params.id);

    if (!id) {
      return res.status(400).send({
        success: false,
        message: "Invalid batch id.",
      });
    }

    const operatorIds = batchService.getOperatorIdCandidates(operator);
    const batch = await batchService.findBatchByIdAndOperator(
      id,
      operatorIds
    );

    if (!batch) {
      return res.status(404).send({
        success: false,
        message: "Batch not found",
      });
    }

    if (await batchService.hasConfirmedOrders(id)) {
      return res.status(409).send({
        success: false,
        message:
          "Cannot delete batch because it has one or more confirmed orders.",
      });
    }

    const deleted = await batchService.deleteBatch(id);

    if (!deleted) {
      return res.status(404).send({
        success: false,
        message: "Batch not found",
      });
    }

    return res.status(200).send({
      success: true,
      message: "Batch deleted successfully",
      data: batch,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Failed to delete batch",
    });
  }
};

export {
  createBatch,
  getOperatorBatches,
  getBatchById,
  updateBatch,
  deleteBatch,
};
