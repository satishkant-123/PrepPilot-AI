import { ZodError } from "zod";
import { env } from "../config/env.js";
import { AppError } from "../utils/appError.js";

/**
 * Handles unmatched API routes (and unmatched non-SPA routes).
 */
export function notFoundHandler(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, "NOT_FOUND"));
}

/**
 * Centralized Express 5 error-handling middleware.
 * Formats known operational, validation, and database errors safely without leaking secrets.
 */
export function errorHandler(err, _req, res, _next) {
  let statusCode = 500;
  let code = "INTERNAL_SERVER_ERROR";
  let message = "An unexpected error occurred.";
  let errors;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    code = err.code;
    message = err.message;
    errors = err.details;
  } else if (err instanceof ZodError) {
    statusCode = 400;
    code = "VALIDATION_ERROR";
    message = "Request validation failed.";
    errors = err.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    }));
  } else if (err?.type === "entity.too.large" || err?.status === 413) {
    statusCode = 413;
    code = "PAYLOAD_TOO_LARGE";
    message = "Request payload exceeds the allowed size limit.";
  } else if (err instanceof SyntaxError && "body" in err) {
    statusCode = 400;
    code = "INVALID_JSON";
    message = "Malformed JSON request body.";
  } else if (err?.name === "MulterError") {
    statusCode = 400;
    code = "UPLOAD_ERROR";
    message = err.code === "LIMIT_FILE_SIZE" ? "Uploaded file exceeds size limit." : err.message;
  } else if (err?.name === "ValidationError" && err?.errors) {
    statusCode = 400;
    code = "SCHEMA_VALIDATION_ERROR";
    message = "Database validation failed.";
    errors = Object.values(err.errors).map((item) => ({
      field: item.path,
      message: item.message,
    }));
  } else if (err?.name === "CastError") {
    statusCode = 400;
    code = "INVALID_IDENTIFIER";
    message = "Invalid resource identifier format.";
  } else if (err?.code === 11000) {
    statusCode = 409;
    code = "DUPLICATE_RESOURCE";
    const field = Object.keys(err.keyPattern ?? {})[0];
    message = field ? `A record with that ${field} already exists.` : "Duplicate record.";
  } else if (err?.message === "Origin not allowed by CORS") {
    statusCode = 403;
    code = "CORS_FORBIDDEN";
    message = "Origin is not allowed.";
  }

  if (statusCode >= 500 && !env.isTest) {
    console.error("[error]", err);
  }

  const payload = {
    success: false,
    code,
    message,
  };

  if (errors) {
    payload.errors = errors;
  }

  if (!env.isProduction && statusCode >= 500 && err?.stack) {
    payload.stack = err.stack;
  }

  res.status(statusCode).json(payload);
}
