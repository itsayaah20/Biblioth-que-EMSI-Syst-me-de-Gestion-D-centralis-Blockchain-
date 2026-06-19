/**
 * Service API utilisateur — communique avec le backend FastAPI.
 *
 * Toutes les actions (inscription, emprunt, retour) déclenchent automatiquement
 * une transaction blockchain via le backend, ce qui rend les utilisateurs Web2
 * visibles dans l'interface admin Web3.
 */
const API       = import.meta.env.VITE_API_URL || "http://localhost:8000";
const TOKEN_KEY = "lib_token";
const SESS_KEY  = "lib_session";

// ─── Helper fetch avec JWT ───────────────────────────────────────────────────
async function request(path, options = {}) {
  const token = localStorage.getItem(TOKEN_KEY);
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    let err;
    try { err = await res.json(); } catch { err = { detail: `Erreur ${res.status}` }; }
    const msg = Array.isArray(err.detail)
      ? err.detail.map(d => d.msg || JSON.stringify(d)).join(" · ")
      : (err.detail || `Erreur ${res.status}`);
    throw new Error(msg);
  }
  if (res.status === 204) return null;
  return res.json();
}

// ─── Validation client (UX uniquement, validation finale côté backend) ───────
export function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function validatePassword(password) {
  const errors = [];
  if (password.length < 8)            errors.push("Au moins 8 caractères");
  if (!/[A-Z]/.test(password))        errors.push("Au moins une lettre majuscule");
  if (!/[a-z]/.test(password))        errors.push("Au moins une lettre minuscule");
  if (!/[@\-_]/.test(password))       errors.push("Au moins un caractère @ , - ou _");
  return errors;
}

// ─── Auth ────────────────────────────────────────────────────────────────────
export async function registerUser({ name, email, password }) {
  return request("/auth/register", {
    method: "POST",
    body: JSON.stringify({ name, email, password }),
  });
}

export async function loginUser({ email, password }) {
  const result = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  localStorage.setItem(TOKEN_KEY, result.access_token);
  localStorage.setItem(SESS_KEY,  JSON.stringify(result.user));
  return result.user;
}

export function logoutUser() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(SESS_KEY);
}

export function getCurrentSession() {
  try { return JSON.parse(localStorage.getItem(SESS_KEY) || "null"); }
  catch { return null; }
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

// ─── Mot de passe oublié (3 étapes) ──────────────────────────────────────────
export async function requestPasswordReset(email) {
  return request("/auth/forgot/request", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export async function verifyResetCode(email, code) {
  return request("/auth/forgot/verify", {
    method: "POST",
    body: JSON.stringify({ email, code }),
  });
}

export async function resetPassword(email, code, password) {
  return request("/auth/forgot/reset", {
    method: "POST",
    body: JSON.stringify({ email, code, password }),
  });
}

// ─── Actions utilisateur (synchronisées on-chain via backend) ─────────────────
export async function getMyProfile()   { return request("/me/profile"); }
export async function getMyHistory()   { return request("/me/history"); }
export async function getMyBooks()     { return request("/me/books"); }

export async function userBorrow(bookId)   { return request(`/me/borrow/${bookId}`,   { method: "POST" }); }
export async function userReturn(bookId)   { return request(`/me/return/${bookId}`,   { method: "POST" }); }
export async function userReserve(bookId)  { return request(`/me/reserve/${bookId}`,  { method: "POST" }); }
export async function userCancelReservation(bookId) {
  return request(`/me/reserve/${bookId}`, { method: "DELETE" });
}
