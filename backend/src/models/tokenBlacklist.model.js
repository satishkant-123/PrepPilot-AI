import mongoose from "mongoose";

/**
 * Stores SHA-256 hashes of invalidated JWTs (on logout) until their natural expiry.
 * MongoDB's TTL index automatically deletes documents once expiresAt is reached.
 */
const tokenBlacklistSchema = new mongoose.Schema(
  {
    tokenHash: {
      type: String,
      required: [true, "Token hash is required"],
      unique: true,
      index: true,
    },
    expiresAt: {
      type: Date,
      required: [true, "Expiration timestamp is required"],
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

// Automatic cleanup when a token expires
tokenBlacklistSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const TokenBlacklist = mongoose.model("TokenBlacklist", tokenBlacklistSchema);
