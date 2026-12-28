import type { Request, Response } from "express";
import { paymentCollection, type Payment } from "./payment.model.ts";
import loadAllPayments from "./payment.service.ts";
import { getAdminPayments } from "./payment.service.ts";

const getAllPayments = async (req: Request, res: Response) => {
  const payments = await loadAllPayments();
  res.json(payments);
};

const getAdminPaymentsController = async (req: Request, res: Response) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const status = req.query.status ? String(req.query.status).toUpperCase() : undefined;
    const validStatuses = ["VALID", "FAILED", "CANCELLED"];
    if (status && !validStatuses.includes(status))
      return res.status(400).send({ success: false, message: "Invalid status" });
    const search = req.query.search ? String(req.query.search) : undefined;
    const result = await getAdminPayments({ page, limit, status, search });
    return res.status(200).send({
      success: true,
      data: result.payments,
      meta: { page, limit, total: result.total, totalPages: result.totalPages },
      summary: result.summary,
      totalValidRevenue: result.summary.totalValidRevenue,
    });
  } catch (e) {
    console.error(e);
    return res.status(500).send({ success: false, message: "Failed to fetch payments" });
  }
};

export { getAllPayments, getAdminPaymentsController };
