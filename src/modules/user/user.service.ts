import { ObjectId, type Filter, type WithId } from "mongodb";
import { userCollection, type User, type UserRole } from "./user.model.ts";

const USER_PROJECTION = { password: 0, passwordHash: 0 } as const;

const toPublicUser = (user: WithId<User>): Record<string, unknown> => {
  const { password, passwordHash, ...rest } = user as Record<string, unknown>;
  const publicUser: Record<string, unknown> = { ...rest };

  if (user._id) {
    publicUser.id = user._id.toString();
  }

  return publicUser;
};

const buildIdFilter = (id: string): Filter<User> => {
  if (/^[0-9a-fA-F]{24}$/.test(id)) {
    return { $or: [{ _id: new ObjectId(id) }, { id }] };
  }

  return { id };
};

export const listUsers = async (options: {
  page: number;
  limit: number;
  role?: UserRole;
  search?: string;
}): Promise<{ users: Record<string, unknown>[]; total: number }> => {
  const filter: Filter<User> = options.role ? { role: options.role } : {};
  if (options.search) {
    const regex = { $regex: options.search, $options: "i" };
    filter.$or = [{ name: regex }, { email: regex }];
  }
  const skip = (options.page - 1) * options.limit;

  const [users, total] = await Promise.all([
    userCollection
      .find(filter, { projection: USER_PROJECTION })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(options.limit)
      .toArray(),
    userCollection.countDocuments(filter),
  ]);

  return {
    users: users.map(toPublicUser),
    total,
  };
};

export const findUserById = async (
  id: string
): Promise<Record<string, unknown> | null> => {
  const user = await userCollection.findOne(buildIdFilter(id), {
    projection: USER_PROJECTION,
  });

  return user ? toPublicUser(user) : null;
};

export type UpdateVerificationResult =
  | { status: "not_found" }
  | { status: "not_operator" }
  | { status: "updated"; user: Record<string, unknown> };

export const updateOperatorVerification = async (
  id: string,
  isVerified: boolean
): Promise<UpdateVerificationResult> => {
  const filter = buildIdFilter(id);
  const existing = await userCollection.findOne(filter, {
    projection: { _id: 1, role: 1 },
  });

  if (!existing) {
    return { status: "not_found" };
  }

  if (existing.role !== "operator") {
    return { status: "not_operator" };
  }

  const updated = await userCollection.findOneAndUpdate(
    filter,
    { $set: { isVerified, updatedAt: new Date() } },
    { returnDocument: "after", projection: USER_PROJECTION }
  );

  if (!updated) {
    return { status: "not_found" };
  }

  return { status: "updated", user: toPublicUser(updated) };
};

export const updateUserRole = async (
  id: string,
  role: UserRole
): Promise<Record<string, unknown> | null> => {
  const updated = await userCollection.findOneAndUpdate(
    buildIdFilter(id),
    { $set: { role, updatedAt: new Date() } },
    { returnDocument: "after", projection: USER_PROJECTION }
  );

  return updated ? toPublicUser(updated) : null;
};

export interface UpdateProfileInput {
  name?: string;
  phone?: string;
  district?: string;
  address?: string;
  farmName?: string;
  imageBuffer?: Buffer;
  imageMimeType?: string;
}

export const updateUserProfile = async (
  id: string,
  input: UpdateProfileInput
): Promise<Record<string, unknown> | null> => {
  const filter = buildIdFilter(id);
  const existing = await userCollection.findOne(filter, {
    projection: { _id: 1, role: 1 },
  });
  if (!existing) return null;

  const update: Record<string, unknown> = { updatedAt: new Date() };
  if (input.name !== undefined) update.name = input.name;
  if (input.phone !== undefined) update.phone = input.phone;
  if (input.district !== undefined) update.district = input.district;
  if (input.address !== undefined) update.address = input.address;
  if (input.farmName !== undefined && existing.role === "operator") {
    update.farmName = input.farmName;
  }

  if (input.imageBuffer && input.imageMimeType) {
    const key = process.env.IMG_BB_KEY;
    if (!key) {
      throw new Error("IMG_BB_KEY is not configured");
    }
    const form = new FormData();
    form.append("key", key);
    form.append("image", input.imageBuffer.toString("base64"));
    const response = await fetch("https://api.imgbb.com/1/upload", {
      method: "POST",
      body: form,
    });
    const json = (await response.json()) as {
      success?: boolean;
      data?: { url?: string };
    };
    if (!response.ok || !json.success || !json.data?.url) {
      throw new Error("Image upload failed");
    }
    update.image = json.data.url;
  }

  const updated = await userCollection.findOneAndUpdate(
    filter,
    { $set: update },
    { returnDocument: "after", projection: USER_PROJECTION }
  );
  return updated ? toPublicUser(updated) : null;
};
export const updateUserStatus = async (
  id: string,
  isActive: boolean
): Promise<Record<string, unknown> | null> => {
  const filter = buildIdFilter(id);
  const existing = await userCollection.findOne(filter, { projection: { _id: 1, role: 1 } });
  if (!existing) return null;
  if (existing.role === "admin") return null; // prevent modifying admin status
  const updated = await userCollection.findOneAndUpdate(
    filter,
    { $set: { isActive, updatedAt: new Date() } },
    { returnDocument: "after", projection: USER_PROJECTION }
  );
  return updated ? toPublicUser(updated) : null;
};
