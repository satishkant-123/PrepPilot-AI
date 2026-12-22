import { Router } from "express";
import { getDatabaseState, isDatabaseReady } from "../config/database.js";
import { env } from "../config/env.js";

export const healthRouter = Router();

/**
 * GET /api/health
 * Reports application health and database readiness without leaking secrets
 * or internal connection details. Returns 503 when MongoDB is not connected.
 */
healthRouter.get("/", (_req, res) => {
  const dbReady = isDatabaseReady();
  const statusCode = dbReady ? 200 : 503;

  res.status(statusCode).json({
    status: dbReady ? "ok" : "degraded",
    service: "preppilot-ai-api",
    environment: env.NODE_ENV,
    database: {
      ready: dbReady,
      state: getDatabaseState(),
    },
    timestamp: new Date().toISOString(),
  });
});
