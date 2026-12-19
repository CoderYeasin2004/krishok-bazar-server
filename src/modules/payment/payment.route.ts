import { Router } from "express";
import * as paymentController from "./payment.controller.ts";

export const paymentRouter = Router();

paymentRouter.get("/", paymentController.getAllPayments);