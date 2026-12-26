import express from "express";
import { verifyOperator } from "../../middleware/auth.ts";
import { getStats } from "./operator.controller.ts";

export const operatorRouter = express.Router();

operatorRouter.get("/stats", verifyOperator, getStats);
