import { api } from "./api";

export async function registerRequest(payload) {
  const response = await api.post("/auth/register", payload);
  return response.data.user;
}

export async function loginRequest(payload) {
  const response = await api.post("/auth/login", payload);
  return response.data.user;
}

export async function logoutRequest() {
  const response = await api.post("/auth/logout");
  return response.data;
}

export async function fetchCurrentUser() {
  const response = await api.get("/auth/me", {
    validateStatus: (status) => status === 200 || status === 401,
  });

  if (response.status === 401) {
    return null;
  }

  return response.data.user ?? null;
}
