import { TokenBlacklist } from "../models/tokenBlacklist.model.js";
import { User } from "../models/user.model.js";
import { AppError } from "../utils/appError.js";
import {
  AUTH_COOKIE_NAME,
  getAuthCookieOptions,
  getClearAuthCookieOptions,
} from "../utils/cookieOptions.js";
import { hashTokenIdentifier, signAuthToken, verifyAuthToken } from "../utils/jwt.js";

function issueSessionCookie(res, userId) {
  const { token, maxAgeMs } = signAuthToken(userId);
  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions(maxAgeMs));
}

function serializeUser(user) {
  return {
    id: String(user._id),
    username: user.username,
    email: user.email,
    createdAt: user.createdAt,
  };
}

/**
 * POST /api/auth/register
 * Creates a new user account (relying on MongoDB unique indexes to handle concurrent duplicates).
 */
export async function register(req, res) {
  const { username, email, password } = req.body;

  const user = await User.create({
    username,
    email,
    password,
  });

  issueSessionCookie(res, user._id);

  res.status(201).json({
    success: true,
    user: serializeUser(user),
  });
}

/**
 * POST /api/auth/login
 * Authenticates a user by normalized email and password and sets an HTTP-only JWT cookie.
 */
export async function login(req, res, next) {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select("+password");

  if (!user) {
    return next(new AppError("Invalid email or password.", 401, "INVALID_CREDENTIALS"));
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    return next(new AppError("Invalid email or password.", 401, "INVALID_CREDENTIALS"));
  }

  issueSessionCookie(res, user._id);

  return res.status(200).json({
    success: true,
    user: serializeUser(user),
  });
}

/**
 * POST /api/auth/logout
 * Blacklists the current token's `jti` until expiration and clears the HTTP-only cookie.
 */
export async function logout(req, res) {
  const token = req.cookies?.[AUTH_COOKIE_NAME];

  if (token) {
    try {
      const decoded = verifyAuthToken(token);
      if (decoded?.jti && decoded?.exp) {
        const tokenHash = hashTokenIdentifier(decoded.jti);
        const expiresAt = new Date(decoded.exp * 1000);

        await TokenBlacklist.updateOne(
          { tokenHash },
          { $setOnInsert: { tokenHash, expiresAt } },
          { upsert: true }
        );
      }
    } catch {
      // Token is already invalid or expired; proceed to clear the cookie cleanly.
    }
  }

  res.clearCookie(AUTH_COOKIE_NAME, getClearAuthCookieOptions());

  res.status(200).json({
    success: true,
    message: "Signed out successfully.",
  });
}

/**
 * GET /api/auth/me
 * Returns the authenticated user's profile (password excluded).
 */
export function getCurrentUser(req, res) {
  res.status(200).json({
    success: true,
    user: serializeUser(req.user),
  });
}
