// Every request to the backend goes through this file.
const BASE = import.meta.env.VITE_API_URL ?? "/api";
const KEY = "token";

let token = null;
try {
  token = sessionStorage.getItem(KEY);
} catch {
  // Storage can be blocked. The login then lasts until the page is refreshed.
}

export function hasToken() {
  return Boolean(token);
}

export function setToken(value) {
  token = value;
  try {
    if (value) sessionStorage.setItem(KEY, value);
    else sessionStorage.removeItem(KEY);
  } catch {
    // See the note above.
  }
}

async function request(path, options = {}) {
  const headers = { ...options.headers };
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(BASE + path, { ...options, headers });
  } catch {
    throw new Error("Can't reach the server. Check that the backend is running.");
  }

  const data = await response.json().catch(() => null);
  if (response.ok) return data;

  let message = data?.detail;
  if (Array.isArray(message)) message = message[0]?.msg;
  const error = new Error(
    message || "The server had a problem. Check that the backend is running."
  );
  error.status = response.status;
  throw error;
}

function sendJson(path, body, method = "POST") {
  return request(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function login(email, password) {
  const data = await request("/auth/login", {
    method: "POST",
    body: new URLSearchParams({ username: email, password }),
  });
  setToken(data.access_token);
}

export const register = (name, email, password) =>
  sendJson("/auth/register", { name, email, password });
export const getDepartments = () => request("/departments");
export const getPeople = () => request("/users");
export const updatePerson = (id, role, department) =>
  sendJson(`/users/${id}`, { role, department }, "PATCH");
export async function changePassword(current, next) {
  const data = await sendJson("/auth/password", {
    current_password: current,
    new_password: next,
  });
  setToken(data.access_token);
}
export const deleteAccount = (password) =>
  sendJson("/auth/delete-account", { password });
export const resetPassword = (id) =>
  request(`/users/${id}/reset-password`, { method: "POST" });
export const deletePerson = (id) => request(`/users/${id}`, { method: "DELETE" });
export const getMe = () => request("/auth/me");
export const getDocuments = () => request("/documents");
export const getDocument = (id) => request(`/documents/${id}`);
export const deleteDocument = (id) =>
  request(`/documents/${id}`, { method: "DELETE" });
export const askQuestion = (question) => sendJson("/chat", { question });
export const uploadDocument = (formData) =>
  request("/documents", { method: "POST", body: formData });
