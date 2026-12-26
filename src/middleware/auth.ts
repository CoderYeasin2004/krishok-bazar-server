import type { NextFunction, Request, Response } from "express";
import { ObjectId, type Filter, type WithId } from "mongodb";
import { auth } from "../config/auth.ts";
import { userCollection, type User } from "../modules/user/user.model.ts";

declare global {
  namespace Express {
    interface Request {
      user?: WithId<User>;
    }
  }
}

const USER_PROJECTION = { password: 0, passwordHash: 0 } as const;

const getBearerToken = (req: Request): string | null => {
  const header = req.headers.authorization;

  if (typeof header !== "string") {
    return null;
  }

  const match = /^Bearer\s+(.+)$/i.exec(header.trim());

  if (!match) {
    return null;
  }

  const token = match[1].trim();

  return token.length > 0 && !/\s/.test(token) ? token : null;
};

const sendUnauthorized = (res: Response, message = "Authentication required.") =>
  res.status(401).send({
    success: false,
    message,
  });

const sendForbidden = (res: Response, message: string) =>
  res.status(403).send({
    success: false,
    message,
  });

const findUserByToken = async (token: string): Promise<WithId<User> | null> => {
  const result = await auth.api.verifyJWT({
    body: { token },
  });
  const payload = result?.payload;

  if (!payload || typeof payload !== "object") {
    return null;
  }

  const sub = (payload as Record<string, unknown>).sub;

  if (typeof sub !== "string" || sub.trim().length === 0) {
    return null;
  }

  const id = sub.trim();
  const filter: Filter<User> = /^[0-9a-fA-F]{24}$/.test(id)
    ? ({
        $or: [{ _id: new ObjectId(id) }, { id }],
      } as Filter<User>)
    : { id };

  return userCollection.findOne(filter, {
    projection: USER_PROJECTION,
  });
};

const authenticate = async (
  req: Request,
  res: Response
): Promise<WithId<User> | null> => {
  if (req.user) {
    return req.user;
  }

  const token = getBearerToken(req);

  if (!token) {
    sendUnauthorized(res);
    return null;
  }

  let user: WithId<User> | null;

  try {
    user = await findUserByToken(token);
  } catch {
    sendUnauthorized(res, "Invalid or expired token.");
    return null;
  }

  if (!user) {
    sendUnauthorized(res, "Invalid or expired token.");
    return null;
  }

  if ((user as any).isActive === false) {
    sendUnauthorized(res, "Account is inactive.");
    return null;
  }

  req.user = user;
  return user;
};

const verifyToken = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const user = await authenticate(req, res);

  if (!user) {
    return;
  }

  next();
};

const verifyUser = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const user = await authenticate(req, res);

  if (!user) {
    return;
  }

  if (user.role !== "user") {
    sendForbidden(res, "User access required.");
    return;
  }

  next();
};

const verifyOperator = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const user = await authenticate(req, res);

  if (!user) {
    return;
  }

  if (user.role !== "operator") {
    sendForbidden(res, "Operator access required.");
    return;
  }

  if (user.isVerified !== true) {
    sendForbidden(res, "Only verified operators can access this resource.");
    return;
  }

  next();
};

const verifyAdmin = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const user = await authenticate(req, res);

  if (!user) {
    return;
  }

  if (user.role !== "admin") {
    sendForbidden(res, "Admin access required.");
    return;
  }

  next();
};

export { verifyAdmin, verifyOperator, verifyToken, verifyUser };
