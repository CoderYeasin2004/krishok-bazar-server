
import { Router } from "express";
import { verifyAdmin, verifyUser } from "../../middleware/auth.ts";
import * as paymentController from "./payment.controller.ts";
import { getMyPayments } from "../order/order.controller.ts";

export const paymentRouter = Router();

paymentRouter.get("/my", verifyUser, getMyPayments);
paymentRouter.get("/", verifyAdmin, paymentController.getAllPayments);
