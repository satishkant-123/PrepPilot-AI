import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";

export const apiRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: env.RATE_LIMIT_MAX,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    code: "RATE_LIMITED",
    message: "Too many requests. Please try again later.",
  },
});

/**
 * Factory for stricter authentication endpoint rate limiting.
 */
export function createAuthRateLimiter(overrides = {}) {
  return rateLimit({
    windowMs: overrides.windowMs ?? env.AUTH_RATE_LIMIT_WINDOW_MS,
    limit: overrides.limit ?? env.AUTH_RATE_LIMIT_MAX,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      success: false,
      code: "RATE_LIMITED",
      message: "Too many authentication attempts. Please try again later.",
    },
  });
}

/**
 * Factory for dedicated per-user AI generation rate limiting.
 * Must run after `authenticate` so req.user._id is always present.
 */
export function createAiRateLimiter(overrides = {}) {
  return rateLimit({
    windowMs: overrides.windowMs ?? env.AI_RATE_LIMIT_WINDOW_MS,
    limit: overrides.limit ?? env.AI_RATE_LIMIT_MAX,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (req) => `user:${String(req.user?._id ?? "anon")}`,
    message: {
      success: false,
      code: "AI_RATE_LIMITED",
      message: "Too many AI analysis requests. Please wait before generating another report.",
    },
  });
}

export const authRateLimiter = createAuthRateLimiter();
export const aiRateLimiter = createAiRateLimiter();
