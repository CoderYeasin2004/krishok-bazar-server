
import type { Request, Response } from "express";
import { randomUUID } from "node:crypto";
import { ObjectId } from "mongodb";
// @ts-ignore
import SSLCommerzPayment from "sslcommerz-lts";
import { batchCollection } from "../batch/batch.model.ts";
import { userCollection } from "../user/user.model.ts";
import * as orderService from "./order.service.ts";

const storeId = process.env.SSLCOMMERZ_STORE_ID;
const storePass = process.env.SSLCOMMERZ_STORE_PASSWORD;
const isLive = process.env.SSLCOMMERZ_IS_LIVE === "true";
const backendUrl = process.env.BACKEND_URL;
const frontendUrl = process.env.FRONTEND_URL;

const sslcz = () => {
  if (!storeId || !storePass || !backendUrl || !frontendUrl) {
    throw new Error("SSLCommerz environment variables are missing");
  }

  return new (SSLCommerzPayment as any)(
    storeId,
    storePass,
    isLive
  );
};

const getBuyer = async (req: Request) => {
  const id = (req as any).user?._id ?? (req as any).user?.id;

  if (!id) return null;

  let oid: ObjectId;

  try {
    oid = id instanceof ObjectId
      ? id
      : new ObjectId(String(id));
  } catch {
    return null;
  }

  return userCollection.findOne({ _id: oid });
};

export const createOrder = async (
  req: Request,
  res: Response
) => {
  try {
    const buyer = await getBuyer(req);

    if (!buyer) {
      return res.status(401).send({
        success: false,
        message: "User not found",
      });
    }

    const body = req.body ?? {};

    if (!ObjectId.isValid(String(body.batchId ?? ""))) {
      return res.status(400).send({
        success: false,
        message: "Invalid batch id",
      });
    }

    const batchId = new ObjectId(String(body.batchId));
    const batch = await batchCollection.findOne({ _id: batchId });

    if (!batch || batch.status !== "open") {
      return res.status(404).send({
        success: false,
        message: "Batch not available",
      });
    }

    if (
      batch.harvestDate &&
      new Date(batch.harvestDate).getTime() < Date.now()
    ) {
      return res.status(400).send({
        success: false,
        message: "Harvest date passed",
      });
    }

    if (batch.availableKg <= 0) {
      return res.status(400).send({
        success: false,
        message: "Out of stock",
      });
    }

    const quantityKg = Number(body.quantityKg);

    if (
      !Number.isInteger(quantityKg) ||
      quantityKg < batch.minOrderKg ||
      quantityKg > batch.availableKg
    ) {
      return res.status(400).send({
        success: false,
        message: "Invalid quantity",
      });
    }

    const buyerPhone = String(body.buyerPhone ?? "").trim();
    const deliveryDistrict = String(
      body.deliveryDistrict ?? ""
    ).trim();
    const deliveryAddress = String(
      body.deliveryAddress ?? ""
    ).trim();

    if (!buyerPhone || !deliveryDistrict || !deliveryAddress) {
      return res.status(400).send({
        success: false,
        message: "Delivery details required",
      });
    }

    const pricePerKg = Number(batch.pricePerKg);
    const deliveryCharge = Number(batch.deliveryCharge);
    const totalAmount =
      quantityKg * pricePerKg + deliveryCharge;

    if (
      !Number.isFinite(totalAmount) ||
      totalAmount <= 0 ||
      !Number.isFinite(pricePerKg) ||
      pricePerKg <= 0
    ) {
      return res.status(400).send({
        success: false,
        message: "Invalid batch pricing",
      });
    }

    const tranId = `KB-${Date.now()}-${randomUUID()}`;

    const order = await orderService.createOrder({
      batchId,
      batchTitle: batch.cropName,
      cropName: batch.cropName,
      image: null,
      harvestDate: batch.harvestDate,
      operatorEmail: batch.operatorEmail,
      farmName: batch.farmName,
      buyerId: buyer._id!,
      buyerName: buyer.name,
      buyerEmail: buyer.email,
      buyerPhone,
      deliveryAddress,
      deliveryDistrict,
      quantityKg,
      pricePerKg,
      deliveryCharge,
      totalAmount,
      status: "pending",
      paymentStatus: "unpaid",
      tranId,
    });

    return res.status(201).send({
      success: true,
      message: "Order created. Proceed to payment.",
      data: order,
    });
  } catch (error) {
    console.error("Create order error:", error);

    return res.status(500).send({
      success: false,
      message: "Failed to create order",
    });
  }
};

export const getMyOrders = async (
  req: Request,
  res: Response
) => {
  try {
    const buyer = await getBuyer(req);

    if (!buyer) {
      return res.status(401).send({
        success: false,
        message: "User not found",
      });
    }

    const orders = await orderService.findMyOrders(buyer._id!);

    return res.status(200).send({
      success: true,
      data: orders,
    });
  } catch (error) {
    console.error("Get orders error:", error);

    return res.status(500).send({
      success: false,
      message: "Failed to fetch orders",
    });
  }
};

export const initiatePayment = async (
  req: Request,
  res: Response
) => {
  try {
    const tranId = String(req.body?.tranId ?? "").trim();

    if (!tranId) {
      return res.status(400).send({
        success: false,
        message: "Transaction ID required",
      });
    }

    const order = await orderService.findOrderByTranId(tranId);

    if (!order) {
      return res.status(404).send({
        success: false,
        message: "Order not found",
      });
    }

    const buyer = await getBuyer(req);

    if (
      !buyer ||
      String(buyer._id) !== String(order.buyerId)
    ) {
      return res.status(403).send({
        success: false,
        message: "Forbidden",
      });
    }

    if (
      order.status !== "pending" ||
      order.paymentStatus !== "unpaid"
    ) {
      return res.status(400).send({
        success: false,
        message: "This order is not payable",
      });
    }

    if (!backendUrl || !frontendUrl) {
      throw new Error("Payment URLs are not configured");
    }

    const data = {
      total_amount: order.totalAmount,
      currency: "BDT",
      tran_id: order.tranId,

      success_url: `${backendUrl}/api/v1/orders/payment/success`,
      fail_url: `${backendUrl}/api/v1/orders/payment/fail`,
      cancel_url: `${backendUrl}/api/v1/orders/payment/cancel`,
      ipn_url: `${backendUrl}/api/v1/orders/payment/ipn`,

      shipping_method: "Courier",
      product_name: order.cropName,
      product_category: "Agriculture",
      product_profile: "general",

      cus_name: order.buyerName,
      cus_email: order.buyerEmail,
      cus_add1: order.deliveryAddress,
      cus_city: order.deliveryDistrict,
      cus_state: order.deliveryDistrict,
      cus_postcode: "1000",
      cus_country: "Bangladesh",
      cus_phone: order.buyerPhone,

      ship_name: order.buyerName,
      ship_add1: order.deliveryAddress,
      ship_city: order.deliveryDistrict,
      ship_state: order.deliveryDistrict,
      ship_postcode: "1000",
      ship_country: "Bangladesh",
    };

    const ssl = sslcz();
    const apiResponse: any = await ssl.init(data);

    if (
      apiResponse?.status !== "SUCCESS" ||
      !apiResponse?.GatewayPageURL
    ) {
      console.error("SSLCommerz init response:", apiResponse);

      return res.status(502).send({
        success: false,
        message: "Unable to initialize payment gateway",
      });
    }

    return res.status(200).send({
      success: true,
      data: {
        GatewayPageURL: apiResponse.GatewayPageURL,
      },
    });
  } catch (error) {
    console.error("Payment initiation error:", error);

    return res.status(500).send({
      success: false,
      message: "Payment initialization failed",
    });
  }
};

const getCallbackValue = (
  req: Request,
  key: string
): string => {
  const bodyValue = req.body?.[key];
  const queryValue = req.query[key];

  const value = bodyValue ?? queryValue;

  if (Array.isArray(value)) {
    return String(value[0] ?? "").trim();
  }

  return String(value ?? "").trim();
};

const handleCallback = async (
  req: Request,
  res: Response,
  kind: "success" | "fail" | "cancel"
) => {
  const tranId = getCallbackValue(req, "tran_id");
  const valId = getCallbackValue(req, "val_id");

  console.log("SSLCommerz callback received:", {
    kind,
    tranId,
    valId,
    body: req.body,
    query: req.query,
    contentType: req.headers["content-type"],
  });

  if (!frontendUrl) {
    console.error("FRONTEND_URL is not configured");
    return res.status(500).send("Frontend URL is not configured");
  }

  if (!tranId) {
    console.error("SSLCommerz callback missing tran_id");

    return res.redirect(`${frontendUrl}/payment/fail`);
  }

  try {
    if (kind === "success") {
      if (!valId) {
        return res.redirect(
          `${frontendUrl}/payment/fail?tran_id=${encodeURIComponent(tranId)}`
        );
      }

      const ssl = sslcz();
      const validated: any = await ssl.validate({
        val_id: valId,
      });

      const result =
        await orderService.validateAndFinalizePayment(
          tranId,
          valId,
          validated
        );

      console.log("Payment validation result:", result);

      if (result.success || result.refundPending) {
        const status = result.refundPending
          ? "refund_pending"
          : "success";

        return res.redirect(
          `${frontendUrl}/payment/success?tran_id=${encodeURIComponent(tranId)}&status=${status}`
        );
      }

      return res.redirect(
        `${frontendUrl}/payment/fail?tran_id=${encodeURIComponent(tranId)}`
      );
    }

    const result = await orderService.markPaymentFailed(
      tranId,
      req.body ?? {},
      kind === "fail" ? "FAILED" : "CANCELLED"
    );

    console.log("Payment failure processing result:", result);

    const destination =
      kind === "fail" ? "fail" : "cancel";

    return res.redirect(
      `${frontendUrl}/payment/${destination}?tran_id=${encodeURIComponent(tranId)}`
    );
  } catch (error) {
    console.error("Payment callback processing error:", error);

    return res.redirect(
      `${frontendUrl}/payment/fail?tran_id=${encodeURIComponent(tranId)}`
    );
  }
};

export const paymentSuccess = (
  req: Request,
  res: Response
) => handleCallback(req, res, "success");

export const paymentFail = (
  req: Request,
  res: Response
) => handleCallback(req, res, "fail");

export const paymentCancel = (
  req: Request,
  res: Response
) => handleCallback(req, res, "cancel");

export const paymentIpn = async (
  req: Request,
  res: Response
) => {
  const tranId = getCallbackValue(req, "tran_id");
  const valId = getCallbackValue(req, "val_id");

  if (!tranId || !valId) {
    console.error("Invalid payment IPN:", {
      body: req.body,
      query: req.query,
    });

    return res.status(400).send("Invalid payment notification");
  }

  try {
    const ssl = sslcz();

    const validated: any = await ssl.validate({
      val_id: valId,
    });

    const result =
      await orderService.validateAndFinalizePayment(
        tranId,
        valId,
        validated
      );

    if (
      !result.success &&
      !result.refundPending &&
      !result.alreadyProcessed
    ) {
      return res.status(400).send(result.message);
    }

    return res.status(200).send("OK");
  } catch (error) {
    console.error("Payment IPN error:", error);

    return res.status(500).send("Payment processing failed");
  }
};

export const getMyPayments = async (
  req: Request,
  res: Response
) => {
  try {
    const buyer = await getBuyer(req);

    if (!buyer) {
      return res.status(401).send({
        success: false,
        message: "User not found",
      });
    }

    const payments = await orderService.findMyPayments(
      buyer.email
    );

    return res.status(200).send({
      success: true,
      data: payments,
    });
  } catch (error) {
    console.error("Get payments error:", error);

    return res.status(500).send({
      success: false,
      message: "Failed to fetch payments",
    });
  }
};

export const getAdminOrders = async (req: Request, res: Response) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const status = req.query.status as any;
    const validStatuses = ["pending", "confirmed", "dispatched", "delivered", "failed", "cancelled"];
    if (status && !validStatuses.includes(status))
      return res.status(400).send({ success: false, message: "Invalid status" });
    const result = await orderService.listAdminOrders(page, limit, status);
    return res.status(200).send({ success: true, data: result.orders, meta: { page, limit, total: result.total, totalPages: result.totalPages } });
  } catch (e) {
    console.error(e);
    return res.status(500).send({ success: false, message: "Failed to fetch orders" });
  }
};

export const updateAdminOrderStatus = async (req: Request, res: Response) => {
  try {
    let id: ObjectId;
    try { id = new ObjectId(String(req.params.id)); } catch { return res.status(400).send({ success: false, message: "Invalid order id" }); }
    const newStatus = req.body?.status;
    const validStatuses = ["pending", "confirmed", "dispatched", "delivered", "failed", "cancelled"];
    if (!validStatuses.includes(newStatus))
      return res.status(400).send({ success: false, message: "Invalid status" });

    const result = await orderService.updateOrderStatusAdmin(id, newStatus);
    if (result.status === "not_found") return res.status(404).send({ success: false, message: "Order not found" });
    if (result.status === "invalid_transition") return res.status(400).send({ success: false, message: "Invalid status transition" });
    if (result.status === "payment_required") return res.status(400).send({ success: false, message: "Order must be paid before confirmation" });
    return res.status(200).send({ success: true, data: result.order });
  } catch (e) {
    console.error(e);
    return res.status(500).send({ success: false, message: "Failed to update order status" });
  }
};

export const getAdminStats = async (_req: Request, res: Response) => {
  try {
    const stats = await orderService.getAdminStats();
    return res.status(200).send({ success: true, data: stats });
  } catch (e) {
    console.error(e);
    return res.status(500).send({ success: false, message: "Failed to fetch admin stats" });
  }
};
