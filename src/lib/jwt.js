import { createRemoteJWKSet, jwtVerify } from "jose";
import { env } from "../config/env.js";

let jwks = null;

// Verifies BetterAuth-issued JWTs using the server's own public JWKS endpoint.
export async function verifyJwt(token) {
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL("/api/auth/jwks", env.serverUrl));
  }
  const { payload } = await jwtVerify(token, jwks, {
    issuer: env.betterAuthUrl,
    audience: env.betterAuthUrl,
  });
  return payload;
}
