import { env } from "../config/env.js";
import { AppError } from "../utils/appError.js";

const STATE_CHANGING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * CSRF defense-in-depth for cookie-authenticated state-changing requests.
 * Allows requests without an Origin/Referer header (e.g., server-to-server or curl),
 * and verifies browser-sent Origin/Referer matches the configured CLIENT_ORIGIN
 * or the current request's own host (for same-origin production deployment).
 */
export function originGuard(req, _res, next) {
  if (!STATE_CHANGING_METHODS.has(req.method)) {
    return next();
  }

  const originHeader = req.get("origin");
  const refererHeader = req.get("referer");

  let candidateOrigin = null;

  if (originHeader) {
    candidateOrigin = originHeader;
  } else if (refererHeader) {
    try {
      candidateOrigin = new URL(refererHeader).origin;
    } catch {
      return next(new AppError("Invalid Referer header.", 403, "INVALID_ORIGIN"));
    }
  } else {
    // Non-browser client or same-origin request without Origin/Referer header.
    // SameSite=Lax cookies protect browser cross-site form/fetch posts.
    return next();
  }

  const allowed = new Set(env.allowedOrigins.map((o) => o.replace(/\/+$/, "")));
  const requestHost = req.get("host");
  if (requestHost) {
    allowed.add(`${req.protocol}://${requestHost}`);
  }

  if (!allowed.has(candidateOrigin.replace(/\/+$/, ""))) {
    return next(
      new AppError("Cross-origin state-changing request rejected.", 403, "INVALID_ORIGIN")
    );
  }

  return next();
}
