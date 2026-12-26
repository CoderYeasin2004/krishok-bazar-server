import { Router } from "express";
import { verifyToken } from "../../middleware/auth.ts";
import * as aiController from "./ai.controller.ts";

export const aiRouter = Router();

aiRouter.post("/chat", verifyToken, aiController.chat);
