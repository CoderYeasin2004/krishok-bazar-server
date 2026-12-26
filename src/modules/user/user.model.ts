import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

export type UserRole = "user" | "operator" | "admin";

export const USER_ROLES: readonly UserRole[] = ["user", "operator", "admin"];

export interface User {
  _id?: ObjectId;
  id?: string;
  name: string;
  email: string;
  emailVerified?: boolean;
  image?: string | null;
  role: UserRole;
  phone?: string;
  district?: string;
  address?: string;
  farmName?: string;
  isVerified: boolean;
  isActive?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

// Uses the Better Auth "users" collection (modelName in src/config/auth.ts).
export const userCollection = db.collection<User>("users");
