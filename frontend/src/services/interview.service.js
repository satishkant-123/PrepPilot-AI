import { api } from "./api";

/**
 * Generates a new AI interview report via multipart/form-data.
 * Uses a longer timeout because Gemini generation may take 10-30s.
 */
export async function createInterviewReport(formData) {
  const response = await api.post("/interviews", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    // Exceeds backend's 55s total Gemini deadline so client doesn't abort prematurely
    timeout: 70_000,
  });
  return response.data;
}

export async function listInterviewReports(params = {}) {
  const response = await api.get("/interviews", { params });
  return response.data;
}

export async function getInterviewReport(reportId) {
  const response = await api.get(`/interviews/${reportId}`);
  return response.data.report;
}

export async function updateRoadmapTask(reportId, taskKey, completed) {
  const response = await api.patch(`/interviews/${reportId}/tasks`, {
    taskKey,
    completed,
  });
  return response.data.completedTasks;
}

export async function deleteInterviewReport(reportId) {
  const response = await api.delete(`/interviews/${reportId}`);
  return response.data;
}
