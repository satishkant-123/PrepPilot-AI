import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { AppError } from "./appError.js";

const JWT_ISSUER = "preppilot-ai";
const JWT_AUDIENCE = "preppilot-ai-web";
const JWT_ALGORITHM = "HS256";

const DURATION_UNITS_MS = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

function getJwtSecret() {
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) {
    throw new AppError(
      "Authentication service is not properly configured.",
      500,
      "AUTH_CONFIG_ERROR"
    );
  }
  return env.JWT_SECRET;
}

/**
 * Converts short duration strings like "7d", "24h", "30m", "60s" to milliseconds.
 */
export function parseDurationToMs(duration = env.JWT_EXPIRES_IN) {
  const match = /^(\d+)([smhd])$/.exec(String(duration).trim());
  if (!match) {
    return 7 * DURATION_UNITS_MS.d;
  }
  const value = Number(match[1]);
  const unit = match[2];
  return value * DURATION_UNITS_MS[unit];
}

/**
 * Hashes a JWT identifier (`jti`) with SHA-256 before storing or querying in MongoDB.
 */
export function hashTokenIdentifier(identifier) {
  return crypto.createHash("sha256").update(String(identifier)).digest("hex");
}

/**
 * Signs a new JWT containing a unique `jti` claim for revocation support.
 */
export function signAuthToken(userId) {
  const jti = crypto.randomUUID();
  const token = jwt.sign({ sub: String(userId) }, getJwtSecret(), {
    algorithm: JWT_ALGORITHM,
    expiresIn: env.JWT_EXPIRES_IN,
    jwtid: jti,
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });

  return {
    token,
    jti,
    maxAgeMs: parseDurationToMs(env.JWT_EXPIRES_IN),
  };
}

/**
 * Verifies a JWT strictly against expected algorithm, issuer, and audience.
 */
export function verifyAuthToken(token) {
  return jwt.verify(token, getJwtSecret(), {
    algorithms: [JWT_ALGORITHM],
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
}
