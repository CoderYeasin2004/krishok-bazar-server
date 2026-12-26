
import type { Request, Response } from "express";
import { ObjectId, type WithId } from "mongodb";
import type { User } from "../user/user.model.ts";
import {
  BATCH_STATUSES,
  BATCH_STATUS_TRANSITIONS,
  type BatchStatus,
  type NewBatch,
} from "./batch.model.ts";
import * as batchService from "./batch.service.ts";

type AuthenticatedRequest = Request & {
  user?: {
    id?: unknown;
    _id?: unknown;
    userId?: unknown;
  };
};

const MIN_ORDER_KG = 10;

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

  if (rawId instanceof ObjectId) {
    return rawId.toHexString();
  }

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

const isNonNegativeFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

const isBatchStatus = (value: unknown): value is BatchStatus =>
  typeof value === "string" &&
  BATCH_STATUSES.includes(value as BatchStatus);

const parseDate = (value: unknown): Date | null => {
  if (typeof value !== "string" && !(value instanceof Date)) {
    return null;
  }

  const date = value instanceof Date ? value : new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const firstString = (...values: unknown[]): string => {
  for (const value of values) {
    if (typeof value === "string" && value.trim().length > 0) {
      return value;
    }
  }

  return "";
};

const firstNumber = (...values: unknown[]): number => {
  for (const value of values) {
    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }

    if (
      typeof value === "string" &&
      value.trim().length > 0 &&
      Number.isFinite(Number(value))
    ) {
      return Number(value);
    }
  }

  return 0;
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

    if (!isNonEmptyString(body.district)) {
      return res.status(400).send({
        success: false,
        message: "district is required.",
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

    if (
      body.minOrderKg !== undefined &&
      body.minOrderKg !== MIN_ORDER_KG
    ) {
      return res.status(400).send({
        success: false,
        message: `minOrderKg must be ${MIN_ORDER_KG}.`,
      });
    }

    if (!isNonNegativeFiniteNumber(body.deliveryCharge)) {
      return res.status(400).send({
        success: false,
        message:
          "deliveryCharge is required and must be zero or a positive number.",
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

    const newBatch: NewBatch = {
      cropId,
      cropName: crop.name,
      category: crop.category,
      operatorId: operator._id,
      operatorName: operator.name,
      operatorEmail: operator.email,
      farmName: operator.farmName ?? "",
      district: body.district.trim(),
      totalKg: body.totalKg,
      availableKg: body.totalKg,
      pricePerKg: body.pricePerKg,
      minOrderKg: MIN_ORDER_KG,
      deliveryCharge: body.deliveryCharge,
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
    console.error("Create batch error:", error);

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
    console.error("Get operator batches error:", error);

    return res.status(500).send({
      success: false,
      message: "Failed to fetch batches",
    });
  }
};

const parsePositiveInt = (value: unknown, fallback: number): number | null => {
  if (value === undefined || value === "") {
    return fallback;
  }

  if (typeof value !== "string" || !/^\d+$/.test(value)) {
    return null;
  }

  const parsed = Number(value);

  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return null;
  }

  return parsed;
};

const parseQueryString = (value: unknown): string | undefined => {
  if (typeof value !== "string") {
    return undefined;
  }

  const trimmed = value.trim();

  return trimmed.length > 0 ? trimmed : undefined;
};

const isPublicBatchSort = (
  value: unknown
): value is batchService.PublicBatchSort =>
  typeof value === "string" &&
  batchService.PUBLIC_BATCH_SORTS.includes(
    value as batchService.PublicBatchSort
  );

const getPublicBatches = async (req: Request, res: Response) => {
  try {
    const page = parsePositiveInt(req.query.page, 1);
    const limit = parsePositiveInt(
      req.query.limit,
      batchService.DEFAULT_PUBLIC_BATCH_LIMIT
    );

    if (page === null) {
      return res.status(400).send({
        success: false,
        message: "Invalid page. It must be a positive integer.",
      });
    }

    if (limit === null) {
      return res.status(400).send({
        success: false,
        message: "Invalid limit. It must be a positive integer.",
      });
    }

    const sortQuery = parseQueryString(req.query.sort);

    if (
      req.query.sort !== undefined &&
      req.query.sort !== "" &&
      !isPublicBatchSort(sortQuery)
    ) {
      return res.status(400).send({
        success: false,
        message: `Invalid sort. Allowed values: ${batchService.PUBLIC_BATCH_SORTS.join(", ")}.`,
      });
    }

    const {
      batches,
      total,
      page: currentPage,
      totalPages,
    } = await batchService.findPublicBatches({
      search: parseQueryString(req.query.search),
      category: parseQueryString(req.query.category),
      district: parseQueryString(req.query.district),
      sort: isPublicBatchSort(sortQuery) ? sortQuery : undefined,
      page,
      limit,
    });

    return res.status(200).send({
      success: true,
      data: {
        batches,
        total,
        page: currentPage,
        totalPages,
      },
    });
  } catch (error) {
    console.error("Get public batches error:", error);

    return res.status(500).send({
      success: false,
      message: "Failed to fetch public batches",
    });
  }
};

const getPublicBatchById = async (req: Request, res: Response) => {
  try {
    const id = parseObjectId(req.params.id);

    if (!id) {
      return res.status(400).send({
        success: false,
        message: "Invalid batch id.",
      });
    }

    const batch = await batchService.findPublicBatchById(id);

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
    console.error("Get public batch error:", error);

    return res.status(500).send({
      success: false,
      message: "Failed to fetch public batch",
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
    console.error("Get batch by id error:", error);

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

    if (body.district !== undefined) {
      if (!isNonEmptyString(body.district)) {
        return res.status(400).send({
          success: false,
          message: "district must be a non-empty string.",
        });
      }

      updates.district = body.district.trim();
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

    if (body.minOrderKg !== undefined) {
      if (body.minOrderKg !== MIN_ORDER_KG) {
        return res.status(400).send({
          success: false,
          message: `minOrderKg must be ${MIN_ORDER_KG}.`,
        });
      }

      updates.minOrderKg = MIN_ORDER_KG;
    }

    if (body.deliveryCharge !== undefined) {
      if (!isNonNegativeFiniteNumber(body.deliveryCharge)) {
        return res.status(400).send({
          success: false,
          message:
            "deliveryCharge must be zero or a positive number.",
        });
      }

      updates.deliveryCharge = body.deliveryCharge;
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
    console.error("Update batch error:", error);

    return res.status(500).send({
      success: false,
      message: "Failed to update batch",
    });
  }
};

const updateBatchStatus = async (req: Request, res: Response) => {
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

    const nextStatus = req.body?.status;

    if (!isBatchStatus(nextStatus)) {
      return res.status(400).send({
        success: false,
        message: `Invalid status. Allowed statuses: ${BATCH_STATUSES.join(", ")}.`,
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

    if (!BATCH_STATUS_TRANSITIONS[existing.status].includes(nextStatus)) {
      return res.status(409).send({
        success: false,
        message: `Cannot change batch status from "${existing.status}" to "${nextStatus}".`,
      });
    }

    const batch = await batchService.updateBatchStatus(id, nextStatus);

    if (!batch) {
      return res.status(404).send({
        success: false,
        message: "Batch not found",
      });
    }

    await batchService.syncOrdersWithBatchStatus(id, nextStatus);

    return res.status(200).send({
      success: true,
      message: `Batch status updated to ${nextStatus} successfully`,
      data: batch,
    });
  } catch (error) {
    console.error("Update batch status error:", error);

    return res.status(500).send({
      success: false,
      message: "Failed to update batch status",
    });
  }
};

const getBatchOrders = async (req: Request, res: Response) => {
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

    const rawOrders = await batchService.findOrdersByBatchId(id);

    const orders = rawOrders.map((order) => {
      const buyer = isRecord(order.buyer) ? order.buyer : undefined;

      return {
        _id: order._id,
        buyerName: firstString(
          order.buyerName,
          order.customerName,
          buyer?.name
        ),
        buyerPhone: firstString(
          order.buyerPhone,
          order.phone,
          order.customerPhone,
          buyer?.phone
        ),
        deliveryAddress: firstString(
          order.deliveryAddress,
          order.address,
          order.shippingAddress,
          buyer?.address
        ),
        district: firstString(
          order.district,
          order.deliveryDistrict,
          buyer?.district
        ),
        quantity: firstNumber(order.quantityKg, order.quantity, order.kg),
        amount: firstNumber(
          order.amount,
          order.totalAmount,
          order.totalPrice
        ),
        orderStatus: firstString(order.orderStatus, order.status, "pending"),
        paymentStatus: firstString(order.paymentStatus, "pending"),
        createdAt: order.createdAt,
      };
    });

    const summary = orders.reduce(
      (acc, order) => {
        if (order.orderStatus === "cancelled") {
          return acc;
        }

        acc.kgSold += order.quantity;
        acc.revenue += order.amount;

        return acc;
      },
      {
        totalOrders: orders.length,
        kgSold: 0,
        kgLeft: batch.availableKg,
        revenue: 0,
      }
    );

    return res.status(200).send({
      success: true,
      data: {
        orders,
        summary,
      },
    });
  } catch (error) {
    console.error("Get batch orders error:", error);

    return res.status(500).send({
      success: false,
      message: "Failed to fetch batch orders",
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
    console.error("Delete batch error:", error);

    return res.status(500).send({
      success: false,
      message: "Failed to delete batch",
    });
  }
};

export {
  createBatch,
  getOperatorBatches,
  getPublicBatches,
  getPublicBatchById,
  getBatchById,
  updateBatch,
  updateBatchStatus,
  getBatchOrders,
  deleteBatch,
};

const getAdminBatches = async (req: Request, res: Response) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));
    const status = req.query.status as any;
    if (status && !BATCH_STATUSES.includes(status)) {
      return res.status(400).send({ success: false, message: "Invalid status" });
    }
    const result = await batchService.getAdminBatches(page, limit, status);
    return res.status(200).send({
      success: true,
      data: {
        batches: result.batches,
        total: result.total,
        page: result.page,
        limit: result.limit,
        totalPages: result.totalPages,
      },
    });
  } catch (error) {
    console.error("Get admin batches error:", error);
    return res.status(500).send({ success: false, message: "Failed to fetch batches" });
  }
};

export { getAdminBatches };
