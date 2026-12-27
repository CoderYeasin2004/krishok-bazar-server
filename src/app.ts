import express, { type Express, type Request, type Response } from "express";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";

import { auth } from "./config/auth.ts";
import { getFrontendOrigins } from "./config/frontendOrigins.ts";
import router from "./routes/index.ts";

const app: Express = express();

app.use(
  cors({
    origin: getFrontendOrigins(),
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.all("/api/auth/*splat", toNodeHandler(auth));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logger
app.use((req, res, next) => {
  console.log(`[${req.method}] ${req.originalUrl}`);
  next();
});

// Direct test
app.get("/api/v1/direct-test", (_req, res) => {
  res.json({ success: true, message: "Direct route working" });
});

// API routes
app.use("/api/v1", router);

// Root
app.get("/", (_req: Request, res: Response) => {
  res.send("krishok bazar is open!");
});

// 404 handler
app.use((req, res) => {
  console.log("Route not found:", req.method, req.originalUrl);

  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

export default app;