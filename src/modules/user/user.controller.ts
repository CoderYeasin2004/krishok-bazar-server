import type { Request, Response } from "express";
import { USER_ROLES, type UserRole } from "./user.model.ts";
import * as userService from "./user.service.ts";

const MAX_LIMIT = 100;

const parsePositiveInt = (
  value: unknown,
  fallback: number,
  max?: number
): number | null => {
  if (value === undefined) {
    return fallback;
  }

  if (typeof value !== "string" || !/^\d+$/.test(value)) {
    return null;
  }

  const parsed = Number(value);

  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return null;
  }

  if (max !== undefined && parsed > max) {
    return null;
  }

  return parsed;
};

const isValidUserId = (id: string): boolean => {
  if (!id || id.length > 128) {
    return false;
  }

  if (/^[0-9a-fA-F]{24}$/.test(id)) {
    return true;
  }

  return /^[A-Za-z0-9_-]+$/.test(id);
};

const isUserRole = (value: unknown): value is UserRole =>
  typeof value === "string" && USER_ROLES.includes(value as UserRole);

const getAllUsers = async (req: Request, res: Response) => {
  try {
    const page = parsePositiveInt(req.query.page, 1);
    const limit = parsePositiveInt(req.query.limit, 10, MAX_LIMIT);
    const roleQuery = req.query.role;

    if (page === null) {
      return res.status(400).send({
        success: false,
        message: "Invalid page. It must be a positive integer.",
      });
    }

    if (limit === null) {
      return res.status(400).send({
        success: false,
        message: `Invalid limit. It must be an integer between 1 and ${MAX_LIMIT}.`,
      });
    }

    if (roleQuery !== undefined && !isUserRole(roleQuery)) {
      return res.status(400).send({
        success: false,
        message: `Invalid role. Allowed roles: ${USER_ROLES.join(", ")}.`,
      });
    }

    const { users, total } = await userService.listUsers({
      page,
      limit,
      role: roleQuery,
      search: typeof req.query.search === "string" ? req.query.search : undefined,
    });

    return res.status(200).send({
      success: true,
      data: users,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Failed to fetch users",
    });
  }
};

const getUserById = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id ?? "").trim();

    if (!isValidUserId(id)) {
      return res.status(400).send({
        success: false,
        message: "Invalid user id.",
      });
    }

    const user = await userService.findUserById(id);

    if (!user) {
      return res.status(404).send({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).send({
      success: true,
      data: user,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Failed to fetch user",
    });
  }
};

const updateOperatorVerification = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id ?? "").trim();

    if (!isValidUserId(id)) {
      return res.status(400).send({
        success: false,
        message: "Invalid user id.",
      });
    }

    const isVerified = req.body?.isVerified;

    if (typeof isVerified !== "boolean") {
      return res.status(400).send({
        success: false,
        message: "isVerified must be a boolean.",
      });
    }

    const result = await userService.updateOperatorVerification(
      id,
      isVerified
    );

    if (result.status === "not_found") {
      return res.status(404).send({
        success: false,
        message: "User not found",
      });
    }

    if (result.status === "not_operator") {
      return res.status(400).send({
        success: false,
        message: "User is not an operator.",
      });
    }

    return res.status(200).send({
      success: true,
      message: `Operator ${isVerified ? "verified" : "unverified"} successfully`,
      data: result.user,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Failed to update operator verification",
    });
  }
};

const updateUserRole = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id ?? "").trim();

    if (!isValidUserId(id)) {
      return res.status(400).send({
        success: false,
        message: "Invalid user id.",
      });
    }

    const role = req.body?.role;

    if (!isUserRole(role)) {
      return res.status(400).send({
        success: false,
        message: `Invalid role. Allowed roles: ${USER_ROLES.join(", ")}.`,
      });
    }

    const user = await userService.updateUserRole(id, role);

    if (!user) {
      return res.status(404).send({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).send({
      success: true,
      message: "User role updated successfully",
      data: user,
    });
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: "Failed to update user role",
    });
  }
};

export {
  getAllUsers,
  getUserById,
  updateOperatorVerification,
  updateUserRole,
};

const updateUserStatus = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id ?? "").trim();
    if (!isValidUserId(id)) {
      return res.status(400).send({ success: false, message: "Invalid user id." });
    }
    const isActive = req.body?.isActive;
    if (typeof isActive !== "boolean") {
      return res.status(400).send({ success: false, message: "isActive must be a boolean." });
    }
    const user = await userService.updateUserStatus(id, isActive);
    if (!user) {
      return res.status(404).send({ success: false, message: "User not found or admin account cannot be modified." });
    }
    return res.status(200).send({ success: true, message: `User ${isActive ? "activated" : "deactivated"} successfully`, data: user });
  } catch (error) {
    return res.status(500).send({ success: false, message: "Failed to update user status" });
  }
};

import multer from "multer";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      cb(new Error("Invalid image type"));
      return;
    }
    cb(null, true);
  },
});

const updateMyProfile = async (req: Request, res: Response) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).send({ success: false, message: "Authentication required." });
    const id = user._id?.toString() ?? (user as any).id;
    const updated = await userService.updateUserProfile(id, {
      name: typeof req.body?.name === "string" ? req.body.name : undefined,
      phone: typeof req.body?.phone === "string" ? req.body.phone : undefined,
      district: typeof req.body?.district === "string" ? req.body.district : undefined,
      address: typeof req.body?.address === "string" ? req.body.address : undefined,
      farmName: typeof req.body?.farmName === "string" ? req.body.farmName : undefined,
      imageBuffer: req.file?.buffer,
      imageMimeType: req.file?.mimetype,
    });
    if (!updated) return res.status(404).send({ success: false, message: "User not found" });
    return res.status(200).send({ success: true, message: "Profile updated", data: updated });
  } catch (error) {
    return res.status(500).send({ success: false, message: "Failed to update profile" });
  }
};

export { updateUserStatus, updateMyProfile, upload };
