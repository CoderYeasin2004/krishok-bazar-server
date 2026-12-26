import { Router } from "express";
import { verifyAdmin } from "../../middleware/auth.ts";
import * as paymentController from "./payment.controller.ts";

export const paymentRouter = Router();

paymentRouter.get("/", verifyAdmin, paymentController.getAllPayments);