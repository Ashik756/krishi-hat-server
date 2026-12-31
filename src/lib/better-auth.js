import mongoose from "mongoose";
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { jwt } from "better-auth/plugins";
import { APIError } from "better-auth/api";
import { env } from "../config/env.js";
import { connectDB } from "../config/db.js";

let authInstance = null;

// Created lazily after the DB connection exists (required by the MongoDB adapter).
export async function getAuth() {
  if (authInstance) return authInstance;

  await connectDB();

  authInstance = betterAuth({
    baseURL: env.betterAuthUrl,
    basePath: "/api/auth",
    secret: env.betterAuthSecret,
    trustedOrigins: [...new Set([env.betterAuthUrl, env.clientUrl, "http://localhost:3000"])],
    database: mongodbAdapter(mongoose.connection.db, { usePlural: true }),
    emailAndPassword: { enabled: true, minPasswordLength: 6 },
    account: {
      accountLinking: {
        enabled: true,
        trustedProviders: ["google"],
        // Local email/password accounts are not email-verified, so allow a Google
        // sign-in with the same email to link to the existing account.
        requireLocalEmailVerified: false,
      },
    },
    socialProviders: {
      google: {
        clientId: env.googleClientId,
        clientSecret: env.googleClientSecret,
      },
    },
    user: {
      additionalFields: {
        role: { type: "string", required: false, input: true },
        phone: { type: "string", required: false, input: true },
        district: { type: "string", required: false, input: true },
        address: { type: "string", required: false, input: true },
        farmName: { type: "string", required: false, input: true },
        isVerified: { type: "boolean", required: false, input: false },
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            // Admin can never be chosen at registration; isVerified is always false initially.
            const role = user.role === "operator" ? "operator" : "user";
            if (role === "operator" && !user.farmName?.trim()) {
              throw new APIError("BAD_REQUEST", {
                message: "Farm / Group Name is required for operator accounts",
              });
            }
            return {
              data: {
                ...user,
                role,
                isVerified: false,
                farmName: role === "operator" ? user.farmName.trim() : undefined,
              },
            };
          },
        },
        update: {
          before: async (data) => {
            // Role/verification can only change through the admin-only API, never via auth updateUser.
            if (data.role !== undefined || data.isVerified !== undefined) {
              throw new APIError("FORBIDDEN", { message: "Role cannot be changed" });
            }
          },
        },
      },
    },
    plugins: [
      jwt({
        jwt: {
          expirationTime: "7d",
          definePayload: ({ user }) => ({
            email: user.email,
            name: user.name,
            role: user.role,
          }),
        },
      }),
    ],
  });

  return authInstance;
}
