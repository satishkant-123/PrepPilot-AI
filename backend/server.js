import http from "node:http";
import { createApp } from "./src/app.js";
import { connectToDatabase, disconnectFromDatabase } from "./src/config/database.js";
import { assertProductionEnv, env, getMissingEnvWarnings } from "./src/config/env.js";

const HOST = "0.0.0.0";

async function bootstrap() {
  if (env.isProduction) {
    assertProductionEnv(env);
  } else {
    const warnings = getMissingEnvWarnings(env);
    for (const warning of warnings) {
      console.warn(`[env] ${warning}`);
    }
  }

  const dbResult = await connectToDatabase(env.MONGO_URI);
  if (!dbResult.connected) {
    console.warn(`[database] Starting in degraded mode: ${dbResult.reason}`);
  }

  const app = createApp();
  const server = http.createServer(app);

  server.listen(env.PORT, HOST, () => {
    console.info(
      `[server] PrepPilot AI listening on http://${HOST}:${env.PORT} (${env.NODE_ENV})`
    );
  });

  let isShuttingDown = false;

  async function shutdown(signal) {
    if (isShuttingDown) {
      return;
    }
    isShuttingDown = true;
    console.info(`[server] Received ${signal}. Starting graceful shutdown...`);

    const forceExitTimer = setTimeout(() => {
      console.error("[server] Forced shutdown after timeout.");
      process.exit(1);
    }, 10_000);
    forceExitTimer.unref();

    server.close(async (closeError) => {
      if (closeError) {
        console.error("[server] Error closing HTTP server:", closeError.message);
      }

      try {
        await disconnectFromDatabase();
        console.info("[server] Shutdown complete.");
        process.exit(closeError ? 1 : 0);
      } catch (dbError) {
        console.error("[database] Error closing connection:", dbError.message);
        process.exit(1);
      }
    });
  }

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

bootstrap().catch((error) => {
  console.error("[startup] Failed to start server:", error.message);
  process.exit(1);
});
