import { Router } from "express";
import * as userController from "./user.controller.ts";

export const userRouter = Router();

userRouter.get("/", userController.getAllUsers);
userRouter.get("/:id", userController.getUserById);
userRouter.patch("/:id/verify", userController.updateOperatorVerification);
userRouter.patch("/:id/role", userController.updateUserRole);
