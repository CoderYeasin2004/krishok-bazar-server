import { ObjectId, type Filter, type WithId } from "mongodb";
import { db } from "../../config/db.ts";
import {
  cropCollection,
  type Crop,
} from "../crop/crop.model.ts";
import { userCollection, type User } from "../user/user.model.ts";
import {
  batchCollection,
  type Batch,
  type BatchStatus,
  type NewBatch,
} from "./batch.model.ts";

const orderCollection = db.collection("orders");

export type BatchUpdate = Partial<
  Pick<
    Batch,
    | "cropId"
    | "cropName"
    | "category"
    | "totalKg"
    | "availableKg"
    | "pricePerKg"
    | "harvestDate"
  >
>;

export interface PublicBatch {
  _id: ObjectId;
  cropId: ObjectId | string;
  cropName: string;
  category: Batch["category"];
  operatorName: string;
  farmName: string;
  totalKg: number;
  availableKg: number;
  pricePerKg: number;
  harvestDate: Date;
  status: BatchStatus;
  createdAt: Date;
  imageUrl: string | null;
}

export interface PublicBatchDetails {
  _id: ObjectId;
  title: string;
  description: string | null;
  image: string | null;
  cropName: string;
  category: Batch["category"];
  district: string | null;
  harvestDate: Date | null;
  totalKg: number;
  availableKg: number;
  pricePerKg: number;
  minOrderKg: number | null;
  deliveryCharge: number | null;
  operatorName: string;
  farmName: string;
  createdAt: Date | null;
}

export const findOperatorById = async (
  id: string
): Promise<WithId<User> | null> => {
  const filter: Filter<User> = /^[0-9a-fA-F]{24}$/.test(id)
    ? {
        $or: [
          { _id: new ObjectId(id) },
          { _id: id },
          { id },
        ],
      } as Filter<User>
    : { id };

  return userCollection.findOne(filter, {
    projection: {
      _id: 1,
      id: 1,
      name: 1,
      email: 1,
      role: 1,
      isVerified: 1,
      farmName: 1,
    },
  });
};

export const getOperatorIdCandidates = (
  operator: WithId<User>
): (ObjectId | string)[] => {
  const ids: (ObjectId | string)[] = [];

  if (operator._id) {
    ids.push(operator._id, operator._id.toString());
  }

  if (operator.id) {
    ids.push(operator.id);
  }

  return ids;
};

export const findCropById = async (
  id: ObjectId
): Promise<WithId<Crop> | null> => {
  return cropCollection.findOne({ _id: id });
};

export const createBatch = async (
  batch: NewBatch
): Promise<WithId<Batch>> => {
  const document: Batch = {
    ...batch,
    createdAt: new Date(),
  };

  const result = await batchCollection.insertOne(document);

  return { ...document, _id: result.insertedId };
};

export const findBatchesByOperator = async (
  operatorIds: (ObjectId | string)[]
): Promise<WithId<Batch>[]> => {
  return batchCollection
    .find({ operatorId: { $in: operatorIds } })
    .sort({ createdAt: -1 })
    .toArray();
};

export const findPublicBatches = async (): Promise<PublicBatch[]> => {
  return batchCollection
    .aggregate<PublicBatch>([
      {
        $match: {
          status: "open",
          availableKg: { $gt: 0 },
        },
      },
      {
        $sort: {
          createdAt: -1,
        },
      },
      {
        $lookup: {
          from: "crops",
          let: { cropId: "$cropId" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $or: [
                    { $eq: ["$_id", "$$cropId"] },
                    {
                      $eq: [
                        { $toString: "$_id" },
                        {
                          $cond: [
                            { $eq: [{ $type: "$$cropId" }, "objectId"] },
                            { $toString: "$$cropId" },
                            "$$cropId",
                          ],
                        },
                      ],
                    },
                  ],
                },
              },
            },
            {
              $project: {
                image: 1,
              },
            },
          ],
          as: "crop",
        },
      },
      {
        $project: {
          _id: 1,
          cropId: 1,
          cropName: 1,
          category: 1,
          operatorName: 1,
          farmName: 1,
          totalKg: 1,
          availableKg: 1,
          pricePerKg: 1,
          harvestDate: 1,
          status: 1,
          createdAt: 1,
          imageUrl: {
            $ifNull: [{ $arrayElemAt: ["$crop.image", 0] }, null],
          },
        },
      },
    ])
    .toArray();
};

export const findPublicBatchById = async (
  id: ObjectId
): Promise<PublicBatchDetails | null> => {
  const [batch] = await batchCollection
    .aggregate<PublicBatchDetails>([
      {
        $match: {
          _id: id,
          status: "open",
          availableKg: { $gt: 0 },
        },
      },
      {
        $limit: 1,
      },
      {
        $lookup: {
          from: "crops",
          let: { cropId: "$cropId" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $or: [
                    { $eq: ["$_id", "$$cropId"] },
                    {
                      $eq: [
                        { $toString: "$_id" },
                        {
                          $cond: [
                            { $eq: [{ $type: "$$cropId" }, "objectId"] },
                            { $toString: "$$cropId" },
                            "$$cropId",
                          ],
                        },
                      ],
                    },
                  ],
                },
              },
            },
            {
              $project: {
                name: 1,
                category: 1,
                image: 1,
                description: 1,
              },
            },
          ],
          as: "crop",
        },
      },
      {
        $lookup: {
          from: "users",
          let: { operatorId: "$operatorId" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $or: [
                    { $eq: ["$_id", "$$operatorId"] },
                    { $eq: ["$id", "$$operatorId"] },
                    {
                      $eq: [
                        { $toString: "$_id" },
                        {
                          $cond: [
                            { $eq: [{ $type: "$$operatorId" }, "objectId"] },
                            { $toString: "$$operatorId" },
                            "$$operatorId",
                          ],
                        },
                      ],
                    },
                    {
                      $eq: [
                        "$id",
                        {
                          $cond: [
                            { $eq: [{ $type: "$$operatorId" }, "objectId"] },
                            { $toString: "$$operatorId" },
                            "$$operatorId",
                          ],
                        },
                      ],
                    },
                  ],
                },
              },
            },
            {
              $project: {
                district: 1,
              },
            },
          ],
          as: "operator",
        },
      },
      {
        $project: {
          _id: 1,
          title: {
            $ifNull: [
              "$title",
              {
                $ifNull: [
                  "$cropName",
                  {
                    $ifNull: [
                      { $arrayElemAt: ["$crop.name", 0] },
                      "",
                    ],
                  },
                ],
              },
            ],
          },
          description: {
            $ifNull: [
              "$description",
              {
                $ifNull: [
                  { $arrayElemAt: ["$crop.description", 0] },
                  null,
                ],
              },
            ],
          },
          image: {
            $ifNull: [
              "$image",
              {
                $ifNull: [
                  { $arrayElemAt: ["$crop.image", 0] },
                  null,
                ],
              },
            ],
          },
          cropName: {
            $ifNull: [
              "$cropName",
              {
                $ifNull: [
                  { $arrayElemAt: ["$crop.name", 0] },
                  "",
                ],
              },
            ],
          },
          category: {
            $ifNull: [
              "$category",
              {
                $ifNull: [
                  { $arrayElemAt: ["$crop.category", 0] },
                  "",
                ],
              },
            ],
          },
          district: {
            $ifNull: [
              "$district",
              {
                $ifNull: [
                  { $arrayElemAt: ["$operator.district", 0] },
                  null,
                ],
              },
            ],
          },
          harvestDate: 1,
          totalKg: 1,
          availableKg: 1,
          pricePerKg: 1,
          minOrderKg: { $ifNull: ["$minOrderKg", null] },
          deliveryCharge: { $ifNull: ["$deliveryCharge", null] },
          operatorName: { $ifNull: ["$operatorName", ""] },
          farmName: { $ifNull: ["$farmName", ""] },
          createdAt: 1,
        },
      },
    ])
    .toArray();

  return batch ?? null;
};

export const findBatchByIdAndOperator = async (
  id: ObjectId,
  operatorIds: (ObjectId | string)[]
): Promise<WithId<Batch> | null> => {
  return batchCollection.findOne({
    _id: id,
    operatorId: { $in: operatorIds },
  });
};

export const updateBatch = async (
  id: ObjectId,
  updates: BatchUpdate
): Promise<WithId<Batch> | null> => {
  return batchCollection.findOneAndUpdate(
    { _id: id },
    { $set: { ...updates, updatedAt: new Date() } },
    { returnDocument: "after" }
  );
};

export const updateBatchStatus = async (
  id: ObjectId,
  status: BatchStatus
): Promise<WithId<Batch> | null> => {
  return batchCollection.findOneAndUpdate(
    { _id: id },
    { $set: { status, updatedAt: new Date() } },
    { returnDocument: "after" }
  );
};

const buildBatchOrderFilter = (batchId: ObjectId) => ({
  $or: [{ batchId }, { batchId: batchId.toString() }],
});

export const syncOrdersWithBatchStatus = async (
  batchId: ObjectId,
  status: BatchStatus
): Promise<number> => {
  const batchFilter = buildBatchOrderFilter(batchId);
  const updatedAt = new Date();

  if (status === "dispatched") {
    const result = await orderCollection.updateMany(
      { ...batchFilter, status: "confirmed" },
      { $set: { status: "dispatched", updatedAt } }
    );
    return result.modifiedCount;
  }

  if (status === "delivered") {
    const result = await orderCollection.updateMany(
      { ...batchFilter, status: "dispatched" },
      { $set: { status: "delivered", updatedAt } }
    );
    return result.modifiedCount;
  }

  if (status === "cancelled") {
    const result = await orderCollection.updateMany(
      { ...batchFilter, status: "confirmed" },
      {
        $set: {
          status: "cancelled",
          paymentStatus: "refund_pending",
          updatedAt,
        },
      }
    );
    return result.modifiedCount;
  }

  return 0;
};

export const findOrdersByBatchId = async (
  batchId: ObjectId
): Promise<Record<string, unknown>[]> => {
  return orderCollection
    .find(buildBatchOrderFilter(batchId))
    .sort({ createdAt: -1 })
    .toArray();
};

export const hasConfirmedOrders = async (batchId: ObjectId): Promise<boolean> => {
  const count = await orderCollection.countDocuments({
    ...buildBatchOrderFilter(batchId),
    status: "confirmed",
  });

  return count > 0;
};

export const deleteBatch = async (id: ObjectId): Promise<boolean> => {
  const result = await batchCollection.deleteOne({ _id: id });

  return result.deletedCount > 0;
};
