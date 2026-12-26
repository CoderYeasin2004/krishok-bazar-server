import { paymentCollection } from "./payment.model.ts";
import { userCollection } from "../user/user.model.ts";

export interface AdminPaymentsQuery {
  page: number;
  limit: number;
  status?: string;
  search?: string;
}

export const getAdminPayments = async (options: AdminPaymentsQuery) => {
  const filter: any = {};
  if (options.status) filter.status = options.status;
  if (options.search) {
    const regex = { $regex: options.search, $options: "i" };
    filter.$or = [{ tranId: regex }, { buyerEmail: regex }];
  }
  const skip = (options.page - 1) * options.limit;
  const [rawPayments, total] = await Promise.all([
    paymentCollection.find(filter).sort({ createdAt: -1 }).skip(skip).limit(options.limit).toArray(),
    paymentCollection.countDocuments(filter),
  ]);

  const emails = Array.from(new Set(rawPayments.flatMap((p) => [p.buyerEmail, p.operatorEmail])));
  const users = emails.length
    ? await userCollection.find({ email: { $in: emails } }, { projection: { email: 1, name: 1 } }).toArray()
    : [];
  const nameByEmail = new Map(users.map((u: any) => [u.email, u.name]));

  const payments = rawPayments.map((p) => ({
    ...p,
    buyerName: nameByEmail.get(p.buyerEmail) ?? p.buyerEmail,
    operatorName: nameByEmail.get(p.operatorEmail) ?? p.operatorEmail,
  }));

  const [summaryAgg] = await paymentCollection.aggregate([
    {
      $group: {
        _id: null,
        totalPayments: { $sum: 1 },
        validPayments: { $sum: { $cond: [{ $eq: ["$status", "VALID"] }, 1, 0] } },
        failedPayments: { $sum: { $cond: [{ $eq: ["$status", "FAILED"] }, 1, 0] } },
        cancelledPayments: { $sum: { $cond: [{ $eq: ["$status", "CANCELLED"] }, 1, 0] } },
        totalValidRevenue: { $sum: { $cond: [{ $eq: ["$status", "VALID"] }, { $ifNull: ["$amount", 0] }, 0] } },
      },
    },
  ]).toArray();

  const summary = summaryAgg ?? {
    totalPayments: 0,
    validPayments: 0,
    failedPayments: 0,
    cancelledPayments: 0,
    totalValidRevenue: 0,
  };

  return {
    payments,
    total,
    page: options.page,
    limit: options.limit,
    totalPages: Math.ceil(total / options.limit),
    summary,
  };
};

const loadAllPayments = async () => {
  const cursor = await paymentCollection.find({});
  const result = await cursor.toArray();
  return result;
};

export default loadAllPayments;
