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
}): Promise<{ users: Record<string, unknown>[]; total: number }> => {
  const filter: Filter<User> = options.role ? { role: options.role } : {};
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
