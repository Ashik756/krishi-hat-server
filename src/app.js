import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import { toNodeHandler } from "better-auth/node";
import { env } from "./config/env.js";
import { getAuth } from "./lib/better-auth.js";
import userRoutes from "./modules/users/user.route.js";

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

// Feature routes are added here in later steps.

app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ message: err.message || "Internal server error" });
});

export default app;
