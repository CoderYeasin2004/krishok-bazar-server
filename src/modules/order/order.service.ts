
import { ObjectId, type ClientSession } from "mongodb";
import { client } from "../../config/db.ts";
import { batchCollection } from "../batch/batch.model.ts";
import { cropCollection } from "../crop/crop.model.ts";
import { userCollection } from "../user/user.model.ts";
import { paymentCollection } from "../payment/payment.model.ts";
import {
  orderCollection,
  type Order,
  type NewOrder,
  type OrderStatus,
} from "./order.model.ts";

export interface PaymentProcessResult {
  success: boolean;
  message: string;
  refundPending?: boolean;
  alreadyProcessed?: boolean;
}

export const createOrder = async (
  order: NewOrder
): Promise<Order & { _id: ObjectId }> => {
  const doc: Order = {
    ...order,
    createdAt: new Date(),
  };

  const result = await orderCollection.insertOne(doc);

  return {
    ...doc,
    _id: result.insertedId,
  };
};

export const findMyOrders = async (buyerId: string | ObjectId) => {
  const filter =
    buyerId instanceof ObjectId
      ? { $or: [{ buyerId }, { buyerId: buyerId.toString() }] }
      : { buyerId };

  return orderCollection
    .find(filter as any)
    .sort({ createdAt: -1 })
    .toArray();
};

export const findOrderByTranId = async (tranId: string) => {
  return orderCollection.findOne({ tranId });
};

export const findOrderById = async (id: ObjectId | string) => {
  const oid = typeof id === "string" ? new ObjectId(id) : id;

  return orderCollection.findOne({ _id: oid });
};

export const markOrderStatus = async (
  tranId: string,
  status: Order["status"],
  paymentStatus: Order["paymentStatus"],
  extra: Partial<Order> = {}
) => {
  return orderCollection.findOneAndUpdate(
    { tranId },
    {
      $set: {
        status,
        paymentStatus,
        updatedAt: new Date(),
        ...extra,
      },
    },
    { returnDocument: "after" }
  );
};

const createPaymentRecord = async (
  payment: Omit<
    import("../payment/payment.model.ts").Payment,
    "_id" | "createdAt"
  >,
  session: ClientSession
) => {
  const existing = await paymentCollection.findOne(
    {
      tranId: payment.tranId,
      status: payment.status,
    },
    { session }
  );

  if (existing) return;

  await paymentCollection.insertOne(
    {
      ...payment,
      createdAt: new Date(),
    },
    { session }
  );
};

export const savePayment = async (payment: any) => {
  const session = client.startSession();

  try {
    let insertedId: ObjectId | undefined;

    await session.withTransaction(async () => {
      const existing = await paymentCollection.findOne(
        {
          tranId: payment.tranId,
          status: payment.status,
        },
        { session }
      );

      if (existing) {
        insertedId = existing._id;
        return;
      }

      const result = await paymentCollection.insertOne(
        { ...payment, createdAt: new Date() },
        { session }
      );

      insertedId = result.insertedId;
    });

    return insertedId;
  } finally {
    await session.endSession();
  }
};

export const validateAndFinalizePayment = async (
  tranId: string,
  valId: string,
  sslData: any
): Promise<PaymentProcessResult> => {
  if (!tranId || !valId || !sslData) {
    return {
      success: false,
      message: "Missing payment information",
    };
  }

  const order = await findOrderByTranId(tranId);

  if (!order || !order._id) {
    return {
      success: false,
      message: "Order not found",
    };
  }

  if (String(sslData.tran_id ?? "") !== tranId) {
    return {
      success: false,
      message: "Transaction ID mismatch",
    };
  }

  if (
    sslData.val_id &&
    String(sslData.val_id) !== valId
  ) {
    return {
      success: false,
      message: "Validation ID mismatch",
    };
  }

  const sslStatus = String(sslData.status ?? "").toUpperCase();

  if (!["VALID", "VALIDATED"].includes(sslStatus)) {
    return {
      success: false,
      message: "Payment is not valid",
    };
  }

  const amount = Number(sslData.amount);
  const currency = String(sslData.currency ?? "").toUpperCase();

  if (
    !Number.isFinite(amount) ||
    Math.abs(amount - order.totalAmount) > 0.01
  ) {
    return {
      success: false,
      message: "Payment amount mismatch",
    };
  }

  if (currency !== "BDT") {
    return {
      success: false,
      message: "Payment currency mismatch",
    };
  }

  const batchId =
    order.batchId instanceof ObjectId
      ? order.batchId
      : new ObjectId(String(order.batchId));

  const session = client.startSession();

  try {
    const result = await session.withTransaction(
      async (): Promise<PaymentProcessResult> => {
        const currentOrder = await orderCollection.findOne(
          { _id: order._id },
          { session }
        );

        if (!currentOrder) {
          throw new Error("Order not found during payment processing");
        }

        if (currentOrder.paymentStatus === "paid") {
          return {
            success: true,
            message: "Payment already processed",
            alreadyProcessed: true,
          };
        }

        if (
          currentOrder.paymentStatus === "refund_pending" &&
          currentOrder.status === "cancelled"
        ) {
          return {
            success: false,
            message: "Payment already processed. Refund pending.",
            refundPending: true,
            alreadyProcessed: true,
          };
        }

        if (
          currentOrder.status !== "pending" ||
          currentOrder.paymentStatus !== "unpaid"
        ) {
          return {
            success: false,
            message: "Order is no longer payable",
            alreadyProcessed: true,
          };
        }

        const paymentData = {
          orderId: currentOrder._id!,
          batchId,
          tranId,
          valId,
          amount: currentOrder.totalAmount,
          currency: "BDT" as const,
          status: "VALID" as const,
          cardType: sslData.card_type
            ? String(sslData.card_type)
            : undefined,
          buyerEmail: currentOrder.buyerEmail,
          operatorEmail: currentOrder.operatorEmail,
          cropName: currentOrder.cropName,
        };

        const stockResult = await batchCollection.updateOne(
          {
            _id: batchId,
            status: "open",
            availableKg: { $gte: currentOrder.quantityKg },
          },
          {
            $inc: {
              availableKg: -currentOrder.quantityKg,
            },
            $set: {
              updatedAt: new Date(),
            },
          },
          { session }
        );

        if (stockResult.modifiedCount !== 1) {
          const orderUpdate = await orderCollection.updateOne(
            {
              _id: currentOrder._id,
              status: "pending",
              paymentStatus: "unpaid",
            },
            {
              $set: {
                status: "cancelled",
                paymentStatus: "refund_pending",
                valId,
                updatedAt: new Date(),
              },
            },
            { session }
          );

          if (orderUpdate.modifiedCount !== 1) {
            throw new Error("Could not update order refund status");
          }

          await createPaymentRecord(paymentData, session);

          return {
            success: false,
            message: "Insufficient stock. Refund pending.",
            refundPending: true,
          };
        }

        const orderUpdate = await orderCollection.updateOne(
          {
            _id: currentOrder._id,
            status: "pending",
            paymentStatus: "unpaid",
          },
          {
            $set: {
              status: "confirmed",
              paymentStatus: "paid",
              valId,
              updatedAt: new Date(),
            },
          },
          { session }
        );

        if (orderUpdate.modifiedCount !== 1) {
          throw new Error("Could not confirm order");
        }

        await createPaymentRecord(paymentData, session);

        return {
          success: true,
          message: "Payment validated and order confirmed",
        };
      }
    );

    return (
      result ?? {
        success: false,
        message: "Payment processing failed",
      }
    );
  } finally {
    await session.endSession();
  }
};

export const markPaymentFailed = async (
  tranId: string,
  sslData: any,
  status: "FAILED" | "CANCELLED"
) => {
  if (!tranId) {
    throw new Error("Transaction ID is required");
  }

  const session = client.startSession();

  try {
    let processResult = {
      success: false,
      message: "Payment failure processing did not complete",
      alreadyProcessed: false,
    };

    await session.withTransaction(async () => {
      const order = await orderCollection.findOne(
        { tranId },
        { session }
      );

      if (!order || !order._id) {
        throw new Error(`Order not found for transaction: ${tranId}`);
      }

      // Do not overwrite an already paid or processed order.
      if (
        order.paymentStatus !== "unpaid" ||
        order.status !== "pending"
      ) {
        processResult = {
          success: true,
          message: "Order already processed",
          alreadyProcessed: true,
        };

        return;
      }

      const updateResult = await orderCollection.updateOne(
        {
          _id: order._id,
          status: "pending",
          paymentStatus: "unpaid",
        },
        {
          $set: {
            status: "failed",
            paymentStatus: "unpaid",
            updatedAt: new Date(),
          },
        },
        { session }
      );

      if (updateResult.modifiedCount !== 1) {
        throw new Error("Failed to update order status");
      }

      await createPaymentRecord(
        {
          orderId: order._id,
          batchId: order.batchId,
          tranId,
          valId: sslData?.val_id
            ? String(sslData.val_id)
            : undefined,
          amount: Number(sslData?.amount ?? order.totalAmount),
          currency: "BDT",
          status,
          cardType: sslData?.card_type
            ? String(sslData.card_type)
            : undefined,
          buyerEmail: order.buyerEmail,
          operatorEmail: order.operatorEmail,
          cropName: order.cropName,
        },
        session
      );

      processResult = {
        success: true,
        message: "Payment failure recorded",
        alreadyProcessed: false,
      };
    });

    return processResult;
  } finally {
    await session.endSession();
  }
};

export const findMyPayments = async (buyerEmail: string) =>
  paymentCollection.find({ buyerEmail }).sort({ createdAt: -1 }).toArray();

export const listAdminOrders = async (
  page: number,
  limit: number,
  status?: OrderStatus
) => {
  const filter: any = status ? { status } : {};
  const skip = (page - 1) * limit;
  const [orders, total] = await Promise.all([
    orderCollection.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),
    orderCollection.countDocuments(filter),
  ]);
  return { orders, total, page, limit, totalPages: Math.ceil(total / limit) };
};

export const ORDER_STATUS_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: [],
  confirmed: ["dispatched", "cancelled"],
  dispatched: ["delivered", "cancelled"],
  delivered: [],
  failed: [],
  cancelled: [],
};

export const updateOrderStatusAdmin = async (id: ObjectId | string, newStatus: OrderStatus) => {
  const order = await findOrderById(id);
  if (!order) return { status: "not_found" as const };
  if (!ORDER_STATUS_TRANSITIONS[order.status].includes(newStatus))
    return { status: "invalid_transition" as const, order };

  if (newStatus === "confirmed" && order.paymentStatus !== "paid")
    return { status: "payment_required" as const, order };

  const update: any = { status: newStatus, updatedAt: new Date() };
  if (newStatus === "cancelled" && order.paymentStatus === "paid") update.paymentStatus = "refund_pending";

  const updated = await orderCollection.findOneAndUpdate({ _id: order._id }, { $set: update }, { returnDocument: "after" });
  return { status: "updated" as const, order: updated };
};

export const getAdminStats = async () => {
  const [totalUsers, totalOperators, pendingOperators, verifiedOperators, totalCrops, totalBatches, totalOrders] = await Promise.all([
    userCollection.countDocuments({ role: "user" }),
    userCollection.countDocuments({ role: "operator" }),
    userCollection.countDocuments({ role: "operator", isVerified: { $ne: true } }),
    userCollection.countDocuments({ role: "operator", isVerified: true }),
    cropCollection.countDocuments({}),
    batchCollection.countDocuments({}),
    orderCollection.countDocuments({}),
  ]);

  const [revenueAgg] = await paymentCollection.aggregate<{ totalRevenue: number }>([
    { $match: { status: "VALID" } },
    { $group: { _id: null, totalRevenue: { $sum: { $ifNull: ["$amount", 0] } } } },
  ]).toArray();

  const revenueByCategory = await paymentCollection.aggregate<{ category: string; revenue: number }>([
    { $match: { status: "VALID" } },
    {
      $lookup: {
        from: "batches",
        let: { bid: "$batchId" },
        pipeline: [
          { $match: { $expr: { $or: [{ $eq: ["$_id", "$$bid"] }, { $eq: [{ $toString: "$_id" }, "$$bid"] }] } } },
          { $project: { category: 1 } },
        ],
        as: "batch",
      },
    },
    { $unwind: { path: "$batch", preserveNullAndEmptyArrays: true } },
    { $group: { _id: { $ifNull: ["$batch.category", "Unknown"] }, revenue: { $sum: { $ifNull: ["$amount", 0] } } } },
    { $project: { _id: 0, category: "$_id", revenue: 1 } },
  ]).toArray();

  return {
    totalUsers,
    totalOperators,
    pendingOperators,
    verifiedOperators,
    totalCrops,
    totalBatches,
    totalOrders,
    totalRevenue: revenueAgg?.totalRevenue ?? 0,
    revenueByCategory,
  };
};
