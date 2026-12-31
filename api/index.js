import app from "../src/app.js";
import { connectDB } from "../src/config/db.js";

// Vercel serverless entry point.
export default async function handler(req, res) {
  try {
    await connectDB();
  } catch (err) {
    console.error("MongoDB connection failed:", err.message);
  }
  return app(req, res);
}
