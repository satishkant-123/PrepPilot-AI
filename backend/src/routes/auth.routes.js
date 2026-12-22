import { Router } from "express";
import { getCurrentUser, login, logout, register } from "../controllers/auth.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { authRateLimiter } from "../middleware/rateLimit.middleware.js";
import { validateBody } from "../middleware/validate.middleware.js";
import { loginSchema, registerSchema } from "../validators/auth.validator.js";

export function createAuthRouter({ rateLimiter = authRateLimiter } = {}) {
  const router = Router();

  router.post("/register", rateLimiter, validateBody(registerSchema), register);
  router.post("/login", rateLimiter, validateBody(loginSchema), login);
  router.post("/logout", logout);
  router.get("/me", authenticate, getCurrentUser);

  return router;
}

export const authRouter = createAuthRouter();
