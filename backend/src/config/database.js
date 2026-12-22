import mongoose from "mongoose";

const READY_STATE_LABELS = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
};

let listenersRegistered = false;

function registerConnectionListeners() {
  if (listenersRegistered) {
    return;
  }

  mongoose.connection.on("connected", () => {
    console.info("[database] Connected to MongoDB.");
  });

  mongoose.connection.on("error", (error) => {
    console.error("[database] MongoDB connection error:", error.message);
  });

  mongoose.connection.on("disconnected", () => {
    console.info("[database] Disconnected from MongoDB.");
  });

  listenersRegistered = true;
}

/**
 * Connects to MongoDB using the provided URI.
 * Returns { connected: boolean, reason?: string } without fabricating success.
 */
export async function connectToDatabase(mongoUri) {
  if (!mongoUri || !mongoUri.trim()) {
    return { connected: false, reason: "MONGO_URI is not configured" };
  }

  registerConnectionListeners();

  try {
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    return { connected: true };
  } catch (error) {
    return {
      connected: false,
      reason: error instanceof Error ? error.message : "Unknown database error",
    };
  }
}

/**
 * Returns true only when Mongoose has an active ready connection.
 */
export function isDatabaseReady() {
  return mongoose.connection.readyState === 1;
}

/**
 * Returns a safe, non-sensitive status label for health checks.
 */
export function getDatabaseState() {
  return READY_STATE_LABELS[mongoose.connection.readyState] ?? "unknown";
}

/**
 * Gracefully closes the MongoDB connection if open or connecting.
 */
export async function disconnectFromDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
}
