import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../../.env"), quiet: true });

// Empty strings in .env break Puppeteer v26's default cache directory lookup.
if (!process.env.PUPPETEER_CACHE_DIR?.trim()) {
  delete process.env.PUPPETEER_CACHE_DIR;
}
if (!process.env.PUPPETEER_EXECUTABLE_PATH?.trim()) {
  delete process.env.PUPPETEER_EXECUTABLE_PATH;
}

const booleanStringSchema = z
  .enum(["true", "false"])
  .optional()
  .transform((value) => (value === undefined ? undefined : value === "true"));

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  MONGO_URI: z.string().trim().default(""),
  JWT_SECRET: z.string().trim().default(""),
  JWT_EXPIRES_IN: z.string().trim().min(2).default("7d"),
  GOOGLE_GENAI_API_KEY: z.string().trim().default(""),
  GEMINI_MODEL: z.string().trim().default("gemini-3.5-flash-lite"),
  CLIENT_ORIGIN: z.string().trim().default("http://localhost:5173"),
  MAX_RESUME_SIZE_MB: z.coerce.number().positive().max(20).default(5),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
  AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900000),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(15),
  AI_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900000),
  AI_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  AI_GLOBAL_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(60),
  AI_MAX_CONCURRENT: z.coerce.number().int().min(1).max(20).default(4),
  COOKIE_SAME_SITE: z.enum(["lax", "strict", "none"]).default("lax"),
  COOKIE_SECURE: booleanStringSchema,
  PUPPETEER_CACHE_DIR: z.string().trim().default(""),
  PUPPETEER_EXECUTABLE_PATH: z.string().trim().default(""),
});

/**
 * Validates environment variables from the supplied object (defaults to process.env).
 * Keeps external credentials optional outside strict mode so the foundation scaffold
 * can be verified safely without fabricating real secrets.
 */
export function loadEnv(source = process.env) {
  const parsed = envSchema.safeParse(source);

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  const data = parsed.data;
  const isProduction = data.NODE_ENV === "production";

  const allowedOrigins = data.CLIENT_ORIGIN.split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);

  return {
    ...data,
    isProduction,
    isTest: data.NODE_ENV === "test",
    allowedOrigins,
    cookieSecure: data.COOKIE_SECURE ?? isProduction,
  };
}

/**
 * Reports missing external-service variables without printing secret values.
 */
export function getMissingEnvWarnings(config) {
  const warnings = [];

  if (!config.MONGO_URI) {
    warnings.push("MONGO_URI is not set — database connection will remain offline.");
  }

  if (!config.JWT_SECRET) {
    warnings.push("JWT_SECRET is not set — required before enabling authentication APIs.");
  } else if (config.JWT_SECRET.length < 32) {
    warnings.push("JWT_SECRET should be at least 32 characters long.");
  }

  if (!config.GOOGLE_GENAI_API_KEY) {
    warnings.push(
      "GOOGLE_GENAI_API_KEY is not set — required before enabling AI analysis endpoints."
    );
  }

  if (!config.GEMINI_MODEL) {
    warnings.push("GEMINI_MODEL is not set.");
  }

  return warnings;
}

/**
 * Strict check used when booting in production mode.
 */
export function assertProductionEnv(config) {
  const errors = [];

  if (!config.MONGO_URI) {
    errors.push("MONGO_URI is required in production.");
  } else if (!/^mongodb(\+srv)?:\/\//.test(config.MONGO_URI)) {
    errors.push("MONGO_URI must start with mongodb:// or mongodb+srv://.");
  }

  if (!config.JWT_SECRET || config.JWT_SECRET.length < 32) {
    errors.push("JWT_SECRET (minimum 32 characters) is required in production.");
  }

  if (!config.GOOGLE_GENAI_API_KEY) {
    errors.push("GOOGLE_GENAI_API_KEY is required in production.");
  }

  if (!Array.isArray(config.allowedOrigins) || config.allowedOrigins.length === 0) {
    errors.push("CLIENT_ORIGIN is required in production.");
  } else {
    for (const origin of config.allowedOrigins) {
      if (origin === "*") {
        errors.push("CLIENT_ORIGIN cannot be '*' when credentials are enabled.");
        continue;
      }
      try {
        const parsed = new URL(origin);
        if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
          errors.push(`CLIENT_ORIGIN entry must use https:// or http://: ${origin}`);
        }
      } catch {
        errors.push(`CLIENT_ORIGIN entry is not a valid URL: ${origin}`);
      }
    }
  }

  if (!config.cookieSecure) {
    errors.push("COOKIE_SECURE must be true in production.");
  }

  if (errors.length > 0) {
    throw new Error(`Production environment check failed: ${errors.join(" ")}`);
  }
}

export const env = loadEnv();
