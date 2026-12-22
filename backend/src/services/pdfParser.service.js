import path from "node:path";
import { PDFParse } from "pdf-parse";
import { AppError } from "../utils/appError.js";

const PDF_MAGIC_HEADER = "%PDF-";
const MAX_PDF_PAGES = 20;
const MAX_EXTRACTED_CHARS = 25_000;
const MIN_MEANINGFUL_TEXT_CHARS = 30;
const PARSE_TIMEOUT_MS = 15_000;

/**
 * Verifies the uploaded buffer starts with the standard PDF magic bytes ("%PDF-").
 */
export function hasValidPdfMagicBytes(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 5) {
    return false;
  }
  return buffer.subarray(0, 5).toString("ascii") === PDF_MAGIC_HEADER;
}

/**
 * Normalizes whitespace and caps extracted resume text to limit memory & AI token usage.
 */
export function normalizeExtractedText(rawText) {
  return String(rawText ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim()
    .slice(0, MAX_EXTRACTED_CHARS);
}

/**
 * Minimizes accidental exposure of obvious personal contact details in stored filenames.
 */
export function sanitizeFileName(originalName) {
  const base = path.basename(String(originalName || "resume.pdf"));
  return base.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
}

/**
 * Redacts common personal identifiers (email, phone) before sending resume text to external AI.
 */
export function redactContactPii(text) {
  return String(text ?? "")
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[REDACTED_EMAIL]")
    .replace(/(?:\+?\d[\d\s\-().]{7,}\d)/g, "[REDACTED_PHONE]");
}

function withTimeout(promise, ms) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(new AppError("PDF parsing timed out.", 408, "PDF_PARSE_TIMEOUT"));
    }, ms);
    timer.unref?.();
  });

  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

/**
 * Extracts normalized plain text from an in-memory PDF Buffer using pdf-parse v2.
 * Always releases parser resources in `finally`. Never logs resume content.
 */
export async function parseResumePdf(buffer, options = {}) {
  const maxPages = options.maxPages ?? MAX_PDF_PAGES;
  const timeoutMs = options.timeoutMs ?? PARSE_TIMEOUT_MS;

  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new AppError("Uploaded PDF file is empty.", 400, "EMPTY_PDF");
  }

  if (!hasValidPdfMagicBytes(buffer)) {
    throw new AppError(
      "File signature does not match a valid PDF document.",
      400,
      "INVALID_PDF_MAGIC_BYTES"
    );
  }

  const parser = new PDFParse({ data: new Uint8Array(buffer) });

  try {
    const info = await withTimeout(parser.getInfo(), timeoutMs);
    const pageCount = Number(info?.total ?? 0);

    if (pageCount > maxPages) {
      throw new AppError(
        `PDF exceeds the maximum supported limit of ${maxPages} pages.`,
        400,
        "PDF_TOO_MANY_PAGES"
      );
    }

    const result = await withTimeout(parser.getText(), timeoutMs);
    const normalized = normalizeExtractedText(result?.text ?? "");

    if (normalized.length < MIN_MEANINGFUL_TEXT_CHARS) {
      throw new AppError(
        "No readable text was found in this PDF. Scanned or image-only PDFs are not supported because OCR is not enabled. Please upload a text-based PDF or enter a self-description instead.",
        400,
        "SCANNED_PDF_UNSUPPORTED"
      );
    }

    return {
      text: normalized,
      pageCount: pageCount || Number(result?.total ?? 1),
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    const name = error?.name || "";
    const message = String(error?.message || "");

    if (/password/i.test(name) || /password/i.test(message)) {
      throw new AppError(
        "Password-protected PDFs cannot be parsed. Please upload an unlocked PDF.",
        400,
        "PASSWORD_PROTECTED_PDF"
      );
    }

    throw new AppError(
      "Unable to parse this PDF file. It may be corrupted or malformed.",
      400,
      "CORRUPTED_PDF"
    );
  } finally {
    try {
      await parser.destroy();
    } catch {
      // Ignore cleanup errors after parsing finishes
    }
  }
}
