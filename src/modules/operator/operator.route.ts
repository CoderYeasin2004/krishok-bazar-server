import express from "express";
import { getStats } from "./operator.controller.ts";

export const operatorRouter = express.Router();

operatorRouter.get("/stats", getStats);
