import { z } from "zod";

const usernameSchema = z
  .string({ error: "Username is required." })
  .trim()
  .min(3, "Username must be at least 3 characters.")
  .max(30, "Username must be at most 30 characters.")
  .regex(
    /^[a-zA-Z0-9_-]+$/,
    "Username may only contain letters, numbers, underscores, and hyphens."
  );

const emailSchema = z
  .string({ error: "Email is required." })
  .trim()
  .toLowerCase()
  .max(254, "Email address is too long.")
  .email("Please provide a valid email address.");

const BCRYPT_MAX_UTF8_BYTES = 72;

const withinBcryptByteLimit = (value) =>
  Buffer.byteLength(value, "utf8") <= BCRYPT_MAX_UTF8_BYTES;

const strongPasswordSchema = z
  .string({ error: "Password is required." })
  .min(8, "Password must be at least 8 characters.")
  .refine(
    withinBcryptByteLimit,
    `Password must be at most ${BCRYPT_MAX_UTF8_BYTES} UTF-8 bytes.`
  )
  .regex(/[a-z]/, "Password must include at least one lowercase letter.")
  .regex(/[A-Z]/, "Password must include at least one uppercase letter.")
  .regex(/[0-9]/, "Password must include at least one number.")
  .regex(/[^a-zA-Z0-9]/, "Password must include at least one special character.");

export const registerSchema = z.object({
  username: usernameSchema,
  email: emailSchema,
  password: strongPasswordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string({ error: "Password is required." })
    .min(1, "Password is required.")
    .refine(
      withinBcryptByteLimit,
      `Password must be at most ${BCRYPT_MAX_UTF8_BYTES} UTF-8 bytes.`
    ),
});
