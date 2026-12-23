import type { WithId } from "mongodb";
import { batchCollection } from "../batch/batch.model.ts";
import {
  findOperatorById,
  getOperatorIdCandidates,
} from "../batch/batch.service.ts";
import { paymentCollection } from "../payment/payment.model.ts";
import type { User } from "../user/user.model.ts";

export interface OperatorStats {
  totalBatches: number;
  openBatches: number;
  totalKgSold: number;
  totalRevenue: number;
}

export const findOperatorForStats = async (
  id: string
): Promise<WithId<User> | null> => {
  return findOperatorById(id);
};

export const getOperatorStats = async (
  operator: WithId<User>
): Promise<OperatorStats> => {
  const operatorIds = getOperatorIdCandidates(operator);

  const [batchStats] = await batchCollection
    .aggregate<{
      totalBatches: number;
      openBatches: number;
      totalKgSold: number;
    }>([
      {
        $match: {
          operatorId: { $in: operatorIds },
        },
      },
      {
        $group: {
          _id: null,
          totalBatches: { $sum: 1 },
          openBatches: {
            $sum: {
              $cond: [{ $eq: ["$status", "open"] }, 1, 0],
            },
          },
          totalKgSold: {
            $sum: {
              $max: [
                0,
                {
                  $subtract: [
                    { $ifNull: ["$totalKg", 0] },
                    { $ifNull: ["$availableKg", 0] },
                  ],
                },
              ],
            },
          },
        },
      },
    ])
    .toArray();

  const [revenueStats] = await paymentCollection
    .aggregate<{ totalRevenue: number }>([
      {
        $match: {
          status: "VALID",
        },
      },
      {
        $lookup: {
          from: "batches",
          let: { paymentBatchId: "$batchId" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $or: [
                    { $eq: ["$_id", "$$paymentBatchId"] },
                    { $eq: [{ $toString: "$_id" }, "$$paymentBatchId"] },
                  ],
                },
              },
            },
            {
              $match: {
                operatorId: { $in: operatorIds },
              },
            },
            {
              $project: {
                _id: 1,
              },
            },
          ],
          as: "batch",
        },
      },
      {
        $match: {
          "batch.0": { $exists: true },
        },
      },
      {
        $group: {
          _id: null,
          totalRevenue: {
            $sum: { $ifNull: ["$amount", 0] },
          },
        },
      },
    ])
    .toArray();

  return {
    totalBatches: batchStats?.totalBatches ?? 0,
    openBatches: batchStats?.openBatches ?? 0,
    totalKgSold: batchStats?.totalKgSold ?? 0,
    totalRevenue: revenueStats?.totalRevenue ?? 0,
  };
};
