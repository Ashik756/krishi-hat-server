import "dotenv/config";

const trimSlash = (url) => (url || "").trim().replace(/\/+$/, "");

export const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: process.env.PORT || 5000,
  mongoUri: process.env.MONGODB_URI || "",
  dbName: process.env.DB_NAME || "krishihaat",
  clientUrl: trimSlash(process.env.CLIENT_URL) || "http://localhost:3000",
  serverUrl: trimSlash(process.env.SERVER_URL) || "http://localhost:5000",
  betterAuthSecret: process.env.BETTER_AUTH_SECRET || "",
  betterAuthUrl: trimSlash(process.env.BETTER_AUTH_URL) || "http://localhost:3000",
  googleClientId: process.env.GOOGLE_CLIENT_ID || "",
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
  imgbbApiKey: process.env.IMGBB_API_KEY || "",
  geminiApiKey: (process.env.GEMINI_API_KEY || "").trim(),
  geminiModel: (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim(),
  adminName: process.env.ADMIN_NAME || "KrishiHaat Admin",
  sslStoreId: (process.env.SSLCOMMERZ_STORE_ID || "").trim(),
  sslStorePassword: (process.env.SSLCOMMERZ_STORE_PASSWORD || "").trim(),
  sslIsLive: String(process.env.SSLCOMMERZ_IS_LIVE || "false").toLowerCase() === "true",
  sslBaseUrl:
    trimSlash(process.env.SSLCOMMERZ_BASE_URL) ||
    (String(process.env.SSLCOMMERZ_IS_LIVE || "false").toLowerCase() === "true"
      ? "https://securepay.sslcommerz.com"
      : "https://sandbox.sslcommerz.com"),
};
