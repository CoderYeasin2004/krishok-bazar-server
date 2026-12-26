import { Router } from "express";
import { verifyUser } from "../../middleware/auth.ts";
import * as aiController from "./ai.controller.ts";

export const aiRouter = Router();

aiRouter.post("/chat", verifyUser, aiController.chat);
