import type { Request, Response } from "express";
import { paymentCollection, type Payment } from "./payment.model.ts";
import  loadAllPayments  from "./payment.service.ts";


const getAllPayments = async(req: Request, res: Response) => {
    const payments = await loadAllPayments();
    res.json(payments);
};

export { getAllPayments };