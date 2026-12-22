import axios from "axios";

/**
 * Shared Axios instance configured for HTTP-only cookie authentication.
 * Uses same-origin "/api" by default (proxied by Vite in local dev and
 * served by Express on the same domain in production).
 * No Authorization Bearer headers or localStorage tokens are used.
 */
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
  withCredentials: true,
  timeout: 15_000,
  headers: {
    "Content-Type": "application/json",
  },
});
