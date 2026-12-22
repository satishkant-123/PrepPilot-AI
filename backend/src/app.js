import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/error.middleware.js";
import { noStore } from "./middleware/noStore.middleware.js";
import { originGuard } from "./middleware/originGuard.middleware.js";
import { apiRateLimiter } from "./middleware/rateLimit.middleware.js";
import { authRouter, createAuthRouter } from "./routes/auth.routes.js";
import { healthRouter } from "./routes/health.routes.js";
import { createInterviewRouter, interviewRouter } from "./routes/interview.routes.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FRONTEND_DIST_DIR = path.resolve(__dirname, "../../frontend/dist");

export function createApp({
  apiRateLimiter: customApiRateLimiter,
  authRateLimiter: customAuthRateLimiter,
  aiRateLimiter: customAiRateLimiter,
} = {}) {
  const app = express();

  app.disable("x-powered-by");

  // Trust Render's reverse proxy in production so req.protocol and rate-limit IP work properly
  if (env.isProduction) {
    app.set("trust proxy", 1);
  }

  // Security headers compatible with our single-origin React SPA
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          "img-src": ["'self'", "data:", "blob:"],
          "connect-src": ["'self'"],
        },
      },
      crossOriginEmbedderPolicy: false,
    })
  );

  // Serve built React static assets BEFORE API CORS so same-origin module scripts/CSS
  // carrying an Origin header are never falsely blocked with 403.
  if (fs.existsSync(FRONTEND_DIST_DIR)) {
    app.use(express.static(FRONTEND_DIST_DIR));
  }

  // Environment-specific CORS scoped strictly to /api
  app.use("/api", (req, res, next) => {
    const requestOrigin = `${req.protocol}://${req.get("host")}`;
    return cors({
      origin(origin, callback) {
        if (
          !origin ||
          origin === requestOrigin ||
          env.allowedOrigins.includes(origin.replace(/\/+$/, ""))
        ) {
          return callback(null, true);
        }
        return callback(new Error("Origin not allowed by CORS"));
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type"],
    })(req, res, next);
  });

  // Body & cookie parsing with explicit request size limits
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));
  app.use(cookieParser());

  // API protections & routes
  app.use("/api", customApiRateLimiter ?? apiRateLimiter);
  app.use("/api", originGuard);
  app.use("/api/health", healthRouter);
  app.use(
    "/api/auth",
    noStore,
    customAuthRateLimiter ? createAuthRouter({ rateLimiter: customAuthRateLimiter }) : authRouter
  );
  app.use(
    "/api/interviews",
    noStore,
    customAiRateLimiter
      ? createInterviewRouter({ rateLimiter: customAiRateLimiter })
      : interviewRouter
  );

  // Unmatched API endpoints always return JSON 404 (Express 5 named wildcard syntax)
  app.all("/api/{*splat}", notFoundHandler);

  // Single Render Web Service: Express 5 catch-all route for React Router client-side routes
  if (fs.existsSync(FRONTEND_DIST_DIR)) {
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(FRONTEND_DIST_DIR, "index.html"));
    });
  } else {
    app.use(notFoundHandler);
  }

  // Centralized error handler must be registered last
  app.use(errorHandler);

  return app;
}

export const app = createApp();
