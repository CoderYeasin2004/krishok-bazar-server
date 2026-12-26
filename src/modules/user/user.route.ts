import { Router } from "express";
import { verifyAdmin } from "../../middleware/auth.ts";
import * as userController from "./user.controller.ts";

export const userRouter = Router();

userRouter.get("/", verifyAdmin, userController.getAllUsers);
userRouter.get("/:id", verifyAdmin, userController.getUserById);
userRouter.patch("/:id/verify", verifyAdmin, userController.updateOperatorVerification);
userRouter.patch("/:id/role", verifyAdmin, userController.updateUserRole);
