import path from "node:path";
import multer from "multer";
import { env } from "../config/env.js";
import { AppError } from "../utils/appError.js";

const MAX_BYTES = env.MAX_RESUME_SIZE_MB * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(["application/pdf"]);

const storage = multer.memoryStorage();

const uploader = multer({
  storage,
  limits: {
    fileSize: MAX_BYTES,
    files: 1,
    fields: 10,
    fieldSize: 64 * 1024,
  },
  fileFilter(_req, file, callback) {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const mimeOk = ALLOWED_MIME_TYPES.has(file.mimetype);

    if (ext !== ".pdf") {
      return callback(
        new AppError("Only PDF (.pdf) resume files are accepted.", 400, "UNSUPPORTED_FILE_EXTENSION")
      );
    }

    if (!mimeOk) {
      return callback(
        new AppError("Invalid file MIME type. Upload a valid PDF file.", 400, "UNSUPPORTED_MIME_TYPE")
      );
    }

    return callback(null, true);
  },
});

/**
 * Middleware accepting a single optional PDF resume upload in memory.
 * Uploaded files are never written to disk.
 */
export const uploadResumeMiddleware = uploader.single("resume");
