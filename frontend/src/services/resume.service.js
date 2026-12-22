import { api } from "./api";

export async function generateTailoredResume(reportId, payload = {}) {
  const response = await api.post(`/interviews/${reportId}/resume`, payload, {
    // Exceeds backend's 55s total Gemini deadline
    timeout: 70_000,
  });
  return response.data;
}

export async function getTailoredResume(reportId) {
  const response = await api.get(`/interviews/${reportId}/resume`, {
    validateStatus: (status) => status === 200 || status === 404,
  });
  if (response.status === 404) {
    return null;
  }
  return response.data.resume;
}

export async function updateTailoredResume(reportId, payload) {
  const response = await api.put(`/interviews/${reportId}/resume`, payload);
  return response.data.resume;
}

export function getResumePreviewUrl(reportId, template, cacheBust = 0) {
  const base = import.meta.env.VITE_API_BASE_URL || "/api";
  const params = new URLSearchParams();
  if (template) params.set("template", template);
  if (cacheBust) params.set("v", String(cacheBust));
  return `${base}/interviews/${reportId}/resume/preview?${params.toString()}`;
}

export async function downloadTailoredResumePdf(reportId, template) {
  const response = await api.post(
    `/interviews/${reportId}/resume/pdf`,
    { template },
    {
      responseType: "blob",
      // Exceeds backend PDF queue (25s) + launch (30s) + render (20s) worst-case budget
      timeout: 80_000,
    }
  );

  const disposition = response.headers?.["content-disposition"] || "";
  const match = /filename="?([^";]+)"?/i.exec(disposition);
  const filename = match?.[1] || "PrepPilot-Resume.pdf";

  const blob = new Blob([response.data], { type: "application/pdf" });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);

  return filename;
}
