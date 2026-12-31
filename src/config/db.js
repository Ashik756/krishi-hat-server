import mongoose from "mongoose";
import { env } from "./env.js";

mongoose.set("strictQuery", true);

// Cached connection so Vercel serverless functions reuse it across invocations.
let cached = globalThis._mongooseCache;
if (!cached) cached = globalThis._mongooseCache = { conn: null, promise: null };

export async function connectDB() {
  if (cached.conn) return cached.conn;
  if (!env.mongoUri) throw new Error("MONGODB_URI is missing in .env");

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(env.mongoUri, { dbName: env.dbName, bufferCommands: false })
      .then((m) => m.connection);
  }

  try {
    cached.conn = await cached.promise;
    return cached.conn;
  } catch (err) {
    cached.promise = null;
    throw err;
  }
}
