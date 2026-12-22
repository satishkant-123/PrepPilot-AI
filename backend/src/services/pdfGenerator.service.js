import puppeteer from "puppeteer";
import { env } from "../config/env.js";
import { AppError } from "../utils/appError.js";
import { renderResumeHtml } from "./resumeTemplate.js";

const DEFAULT_LAUNCH_TIMEOUT_MS = 30_000;
const DEFAULT_RENDER_TIMEOUT_MS = 20_000;
const DEFAULT_QUEUE_TIMEOUT_MS = 25_000;
const DEFAULT_MAX_CONCURRENT = 1;
const DEFAULT_MAX_QUEUE = 5;

/**
 * Produces a safe ASCII download filename for Content-Disposition.
 */
export function sanitizePdfFilename(rawLabel) {
  const slug = String(rawLabel || "Resume")
    .normalize("NFKD")
    .replace(/[^\x00-\x7F]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

  return `PrepPilot-Resume-${slug || "Tailored"}.pdf`;
}

async function defaultRenderHtmlToPdf(html, { launchTimeoutMs, renderTimeoutMs }) {
  const launchOptions = {
    headless: true,
    timeout: launchTimeoutMs,
  };

  if (env.PUPPETEER_EXECUTABLE_PATH) {
    launchOptions.executablePath = env.PUPPETEER_EXECUTABLE_PATH;
  }

  let browser;
  let page;

  try {
    browser = await puppeteer.launch(launchOptions);
    page = await browser.newPage();
    page.setDefaultTimeout(renderTimeoutMs);

    // Harden rendering context: no arbitrary JavaScript and no outbound network requests
    await page.setJavaScriptEnabled(false);
    await page.setRequestInterception(true);
    page.on("request", (req) => {
      req.abort().catch(() => {});
    });

    await page.setContent(html, {
      waitUntil: "domcontentloaded",
      timeout: renderTimeoutMs,
    });

    const pdfBytes = await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
      timeout: renderTimeoutMs,
    });

    return Buffer.from(pdfBytes);
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(
      "PDF generation failed. Please try again later.",
      500,
      "PDF_GENERATION_FAILED"
    );
  } finally {
    try {
      if (page && !page.isClosed()) {
        await page.close();
      }
    } catch {
      // Best-effort cleanup
    }
    try {
      if (browser) {
        await browser.close();
      }
    } catch {
      // Best-effort cleanup
    }
  }
}

/**
 * Creates a bounded-concurrency PDF renderer to prevent Chromium from exhausting memory.
 * Accepts an injectable `renderFn` for deterministic concurrency & cleanup testing.
 */
export function createPdfRenderer(options = {}) {
  const maxConcurrent = options.maxConcurrent ?? DEFAULT_MAX_CONCURRENT;
  const maxQueue = options.maxQueue ?? DEFAULT_MAX_QUEUE;
  const launchTimeoutMs = options.launchTimeoutMs ?? DEFAULT_LAUNCH_TIMEOUT_MS;
  const renderTimeoutMs = options.renderTimeoutMs ?? DEFAULT_RENDER_TIMEOUT_MS;
  const queueTimeoutMs = options.queueTimeoutMs ?? DEFAULT_QUEUE_TIMEOUT_MS;
  const renderFn = options.renderFn ?? defaultRenderHtmlToPdf;

  let active = 0;
  let peakActive = 0;
  const queue = [];

  function runNext() {
    while (active < maxConcurrent && queue.length > 0) {
      const job = queue.shift();
      if (job.expired) {
        continue;
      }
      clearTimeout(job.queueTimer);
      active += 1;
      if (active > peakActive) peakActive = active;

      Promise.resolve()
        .then(() => renderFn(job.html, { launchTimeoutMs, renderTimeoutMs }))
        .then(job.resolve, job.reject)
        .finally(() => {
          active -= 1;
          runNext();
        });
    }
  }

  function renderHtml(html) {
    if (active >= maxConcurrent && queue.length >= maxQueue) {
      return Promise.reject(
        new AppError(
          "PDF generator is busy. Please wait a few seconds and try again.",
          503,
          "PDF_QUEUE_FULL"
        )
      );
    }

    return new Promise((resolve, reject) => {
      const job = { html, resolve, reject, expired: false, queueTimer: null };
      if (active >= maxConcurrent && queueTimeoutMs > 0) {
        job.queueTimer = setTimeout(() => {
          job.expired = true;
          const idx = queue.indexOf(job);
          if (idx !== -1) queue.splice(idx, 1);
          reject(
            new AppError(
              "PDF export request timed out while waiting in queue. Please try again.",
              503,
              "PDF_QUEUE_TIMEOUT"
            )
          );
        }, queueTimeoutMs);
        job.queueTimer.unref?.();
      }
      queue.push(job);
      runNext();
    });
  }

  async function renderResumePdf(content, template = "modern") {
    const html = renderResumeHtml(content, template);
    return renderHtml(html);
  }

  return {
    renderHtml,
    renderResumePdf,
    getStats: () => ({ active, queued: queue.length, peakActive }),
  };
}

export const pdfRenderer = createPdfRenderer();
