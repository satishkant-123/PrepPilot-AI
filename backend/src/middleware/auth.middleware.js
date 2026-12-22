import { TokenBlacklist } from "../models/tokenBlacklist.model.js";
import { User } from "../models/user.model.js";
import { AppError } from "../utils/appError.js";
import { AUTH_COOKIE_NAME, getClearAuthCookieOptions } from "../utils/cookieOptions.js";
import { hashTokenIdentifier, verifyAuthToken } from "../utils/jwt.js";

/**
 * Authenticates requests exclusively via the HTTP-only JWT cookie.
 * No Authorization Bearer fallback is supported by design.
 */
export async function authenticate(req, res, next) {
  const token = req.cookies?.[AUTH_COOKIE_NAME];

  if (!token) {
    return next(new AppError("Authentication required.", 401, "AUTH_REQUIRED"));
  }

  let decoded;
  try {
    decoded = verifyAuthToken(token);
  } catch (err) {
    res.clearCookie(AUTH_COOKIE_NAME, getClearAuthCookieOptions());

    if (err?.name === "TokenExpiredError") {
      return next(new AppError("Your session has expired. Please sign in again.", 401, "TOKEN_EXPIRED"));
    }
    return next(new AppError("Invalid authentication token.", 401, "INVALID_TOKEN"));
  }

  if (!decoded?.sub || !decoded?.jti || !decoded?.exp) {
    res.clearCookie(AUTH_COOKIE_NAME, getClearAuthCookieOptions());
    return next(new AppError("Invalid authentication token payload.", 401, "INVALID_TOKEN"));
  }

  const tokenHash = hashTokenIdentifier(decoded.jti);
  const isRevoked = await TokenBlacklist.exists({ tokenHash });

  if (isRevoked) {
    res.clearCookie(AUTH_COOKIE_NAME, getClearAuthCookieOptions());
    return next(new AppError("Session has been revoked. Please sign in again.", 401, "TOKEN_REVOKED"));
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    res.clearCookie(AUTH_COOKIE_NAME, getClearAuthCookieOptions());
    return next(new AppError("Account no longer exists.", 401, "USER_NOT_FOUND"));
  }

  req.user = user;
  req.auth = {
    jti: decoded.jti,
    exp: decoded.exp,
  };

  return next();
}
