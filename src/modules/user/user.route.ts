import { Router } from "express";
import { verifyAdmin, verifyToken } from "../../middleware/auth.ts";
import * as userController from "./user.controller.ts";

export const userRouter = Router();

userRouter.get("/", verifyAdmin, userController.getAllUsers);
userRouter.get("/:id", verifyAdmin, userController.getUserById);
userRouter.patch("/:id/verify", verifyAdmin, userController.updateOperatorVerification);
userRouter.patch("/:id/role", verifyAdmin, userController.updateUserRole);
userRouter.patch('/:id/status', verifyAdmin, userController.updateUserStatus);
userRouter.patch("/me", verifyToken, userController.upload.single("profileImage"), userController.updateMyProfile);
