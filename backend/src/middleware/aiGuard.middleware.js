import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";
import { AppError } from "../utils/appError.js";

/**
 * Factory for application-wide AI quota protection (in addition to per-user limits).
 */
export function createGlobalAiRateLimiter(overrides = {}) {
  return rateLimit({
    windowMs: overrides.windowMs ?? env.AI_RATE_LIMIT_WINDOW_MS,
    limit: overrides.limit ?? env.AI_GLOBAL_RATE_LIMIT_MAX,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: () => "global-ai",
    message: {
      success: false,
      code: "AI_GLOBAL_QUOTA_REACHED",
      message: "AI capacity limit reached temporarily. Please try again in a few minutes.",
    },
  });
}

/**
 * Factory for bounding concurrent in-flight Gemini requests across the server.
 */
export function createAiConcurrencyGuard(maxConcurrent = env.AI_MAX_CONCURRENT) {
  let inFlight = 0;

  return {
    middleware(_req, res, next) {
      if (inFlight >= maxConcurrent) {
        return next(
          new AppError(
            "AI service is currently handling maximum concurrent requests. Please retry shortly.",
            503,
            "AI_BUSY"
          )
        );
      }

      inFlight += 1;
      let released = false;
      const release = () => {
        if (!released) {
          released = true;
          inFlight = Math.max(0, inFlight - 1);
        }
      };

      res.on("finish", release);
      res.on("close", release);
      return next();
    },
    getInFlight: () => inFlight,
  };
}

export const globalAiRateLimiter = createGlobalAiRateLimiter();
export const aiConcurrencyGuard = createAiConcurrencyGuard();
