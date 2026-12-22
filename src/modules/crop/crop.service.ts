import { ObjectId, type WithId } from "mongodb";
import { db } from "../../config/db.ts";
import {
  cropCollection,
  type Crop,
  type NewCrop,
} from "./crop.model.ts";

// Batches live in their own module; deletion checks reference this collection.
const batchCollection = db.collection("batches");

export const loadAllCropData = async (): Promise<WithId<Crop>[]> => {
  return cropCollection.find({}).toArray();
};

export const findCropById = async (
  id: ObjectId
): Promise<WithId<Crop> | null> => {
  return cropCollection.findOne({ _id: id });
};

export const createCrop = async (
  crop: NewCrop
): Promise<WithId<Crop>> => {
  const document: Crop = {
    ...crop,
    isActive: true,
    createdAt: new Date(),
  };

  const result = await cropCollection.insertOne(document);

  return { ...document, _id: result.insertedId };
};

export const updateCrop = async (
  id: ObjectId,
  updates: Partial<NewCrop>
): Promise<WithId<Crop> | null> => {
  if (Object.keys(updates).length === 0) {
    return cropCollection.findOne({ _id: id });
  }

  return cropCollection.findOneAndUpdate(
    { _id: id },
    { $set: { ...updates, updatedAt: new Date() } },
    { returnDocument: "after" }
  );
};

export const updateCropStatus = async (
  id: ObjectId,
  isActive: boolean
): Promise<WithId<Crop> | null> => {
  return cropCollection.findOneAndUpdate(
    { _id: id },
    { $set: { isActive, updatedAt: new Date() } },
    { returnDocument: "after" }
  );
};

export const isCropUsedByBatch = async (id: ObjectId): Promise<boolean> => {
  const count = await batchCollection.countDocuments({
    $or: [{ cropId: id }, { cropId: id.toString() }],
  });

  return count > 0;
};

export type DeleteCropResult =
  | { status: "not_found" }
  | { status: "in_use" }
  | { status: "deleted"; crop: WithId<Crop> };

export const deleteCrop = async (
  id: ObjectId
): Promise<DeleteCropResult> => {
  const crop = await cropCollection.findOne({ _id: id });

  if (!crop) {
    return { status: "not_found" };
  }

  if (await isCropUsedByBatch(id)) {
    return { status: "in_use" };
  }

  const result = await cropCollection.deleteOne({ _id: id });

  if (result.deletedCount === 0) {
    return { status: "not_found" };
  }

  return { status: "deleted", crop };
};
