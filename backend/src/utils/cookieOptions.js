import { env } from "../config/env.js";

export const AUTH_COOKIE_NAME = "preppilot_token";

/**
 * Returns hardened HTTP-only cookie attributes for JWT auth cookies.
 * Uses SameSite=Lax by default for same-origin deployment, with Secure in production.
 */
export function getAuthCookieOptions(maxAgeMs) {
  const options = {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.COOKIE_SAME_SITE,
    path: "/",
  };

  if (typeof maxAgeMs === "number" && maxAgeMs >= 0) {
    options.maxAge = maxAgeMs;
  }

  return options;
}

export function getClearAuthCookieOptions() {
  return {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.COOKIE_SAME_SITE,
    path: "/",
  };
}
