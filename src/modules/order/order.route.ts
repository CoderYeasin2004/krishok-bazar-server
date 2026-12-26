
import express from "express";
import { verifyUser } from "../../middleware/auth.ts";

import {
  createOrder,
  getMyOrders,
  initiatePayment,
  paymentSuccess,
  paymentFail,
  paymentCancel,
  paymentIpn,
} from "./order.controller.ts";

export const orderRouter = express.Router();

orderRouter.post("/", verifyUser, createOrder);
orderRouter.get("/my", verifyUser, getMyOrders);

orderRouter.post("/payment/initiate", verifyUser, initiatePayment);

// SSLCommerz callbacks
orderRouter.post("/payment/success", paymentSuccess);
orderRouter.post("/payment/fail", paymentFail);
orderRouter.post("/payment/cancel", paymentCancel);
orderRouter.post("/payment/ipn", paymentIpn);
