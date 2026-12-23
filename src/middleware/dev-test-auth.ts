import type { NextFunction, Request, Response } from "express";
import { userCollection } from "../modules/user/user.model.ts";

type RequestWithUser = Request & {
  user?: Record<string, unknown>;
};

/**
 * Temporary development-only authentication for local testing.
 *
 * This middleware is a no-op unless BOTH conditions are true:
 * - NODE_ENV === "development"
 * - ENABLE_DEV_TEST_AUTH === "true"
 *
 * When enabled, it loads the configured operator from MongoDB, verifies the
 * account is an operator and verified, and attaches the actual database user
 * to req.user. No user data is fabricated and production is never bypassed.
 */
export const devTestAuth = async (
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.ENABLE_DEV_TEST_AUTH !== "true"
  ) {
    next();
    return;
  }

  const email = process.env.DEV_TEST_AUTH_EMAIL?.trim();

  if (!email) {
    next();
    return;
  }

  try {
    const user = await userCollection.findOne({ email });

    if (
      user &&
      user.role === "operator" &&
      user.isVerified === true
    ) {
      (req as RequestWithUser).user = user as unknown as Record<string, unknown>;
    }
  } catch {
    // Fail closed: leave req.user unset so the controller returns 401.
  }

  next();
};
