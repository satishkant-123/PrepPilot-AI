import { api } from "./api";

/**
 * Fetches backend health status. Treats HTTP 503 (degraded DB) as a valid
 * JSON response payload so the UI can display database readiness accurately.
 */
export async function fetchHealthStatus() {
  const response = await api.get("/health", {
    validateStatus: (status) => status === 200 || status === 503,
  });

  return {
    httpStatus: response.status,
    data: response.data,
  };
}
