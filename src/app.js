import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import { toNodeHandler } from "better-auth/node";
import { env } from "./config/env.js";
import { getAuth } from "./lib/better-auth.js";
import userRoutes from "./modules/users/user.route.js";
import cropRoutes from "./modules/crop/crop.route.js";
import adminRoutes from "./modules/admin/admin.route.js";
import uploadRoutes from "./modules/upload/upload.route.js";
import batchRoutes from "./modules/batch/batch.route.js";
import orderRoutes from "./modules/order/order.route.js";
import operatorRoutes from "./modules/operator/operator.route.js";
import aiRoutes from "./modules/ai/ai.route.js";
import { paymentCallbackRouter, paymentsRouter } from "./modules/payment/payment.route.js";

const app = express();

const allowedOrigins = [...new Set([env.clientUrl, "http://localhost:3000"].filter(Boolean))];

// Required behind Vercel's proxy for correct protocol/IP handling.
app.set("trust proxy", 1);
app.use(cors({ origin: allowedOrigins, credentials: true }));

// BetterAuth handles /api/auth/* (mounted before express.json so it gets the raw body).
app.all(/^\/api\/auth(\/.*)?$/, async (req, res, next) => {
  try {
    const auth = await getAuth();
    return toNodeHandler(auth)(req, res);
  } catch (err) {
    next(err);
  }
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.get("/", (req, res) => {
  res.json({ name: "KrishiHaat API", status: "ok" });
});

app.get("/health", (req, res) => {
  const states = ["disconnected", "connected", "connecting", "disconnecting"];
  res.json({ status: "ok", db: states[mongoose.connection.readyState] || "unknown" });
});

app.use("/api/users", userRoutes);
app.use("/api/crops", cropRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/batches", batchRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/operator", operatorRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/payment", paymentCallbackRouter);
app.use("/api/payments", paymentsRouter);

// Feature routes are added here in later steps.

app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

app.use((err, req, res, next) => {
  if (err.name === "MulterError") {
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "Image must be 5MB or smaller"
        : "Invalid image upload";
    return res.status(400).json({ message });
  }
  if (err.name === "ValidationError") {
    return res.status(400).json({ message: err.message });
  }
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ message: err.message || "Internal server error" });
});

export default app;
