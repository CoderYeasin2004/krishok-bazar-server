
import express, { type Express, type Request, type Response } from "express";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";

import { auth } from "./config/auth.ts";
import { devTestAuth } from "./middleware/dev-test-auth.ts";
import router from "./routes/index.ts";

const app: Express = express();

app.use(
  cors({
    origin: "http://localhost:3000",
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Better Auth handler before express.json()
app.all("/api/auth/*splat", toNodeHandler(auth));

app.use(express.json());

app.use("/api/v1", devTestAuth, router);

app.get("/", (req: Request, res: Response) => {
  res.send("krishok bazar is open!");
});

export default app;
