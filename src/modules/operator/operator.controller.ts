import type { Request, Response } from "express";
import { ObjectId, type WithId } from "mongodb";
import type { User } from "../user/user.model.ts";
import * as operatorService from "./operator.service.ts";

type AuthenticatedRequest = Request & {
  user?: {
    id?: unknown;
    _id?: unknown;
    userId?: unknown;
  };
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

  const operator = await operatorService.findOperatorForStats(userId);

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
      message: "Only operators can access operator statistics.",
    });
    return null;
  }

  if (!operator.isVerified) {
    res.status(403).send({
      success: false,
      message: "Only verified operators can access operator statistics.",
    });
    return null;
  }

  return operator;
};

const getStats = async (req: Request, res: Response) => {
  try {
    const operator = await requireVerifiedOperator(req, res);

    if (!operator) {
      return;
    }

    const stats = await operatorService.getOperatorStats(operator);

    return res.status(200).send({
      success: true,
      data: stats,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Failed to fetch operator statistics",
    });
  }
};

export { getStats };
