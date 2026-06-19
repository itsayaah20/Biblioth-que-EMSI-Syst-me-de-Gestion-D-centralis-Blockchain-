/**
 * Service catalogue enrichi — récupère les livres avec métadonnées
 * (couverture, description, catégorie...) depuis le backend.
 */
const API       = import.meta.env.VITE_API_URL || "http://localhost:8000";
const TOKEN_KEY = "lib_token";

function authHeaders() {
  const token = localStorage.getItem(TOKEN_KEY);
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request(path, options = {}) {
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      ...(options.body && !(options.body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
      ...authHeaders(),
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    let err;
    try { err = await res.json(); } catch { err = { detail: `HTTP ${res.status}` }; }
    const msg = Array.isArray(err.detail)
      ? err.detail.map(d => d.msg || JSON.stringify(d)).join(" · ")
      : (err.detail || `Erreur ${res.status}`);
    throw new Error(msg);
  }
  return res.status === 204 ? null : res.json();
}

// URL absolue d'une couverture (pour <img src>)
export function coverUrl(coverPath) {
  if (!coverPath) return null;
  return coverPath.startsWith("http") ? coverPath : `${API}${coverPath}`;
}

// ─── Lecture publique ────────────────────────────────────────────────────────
export async function getEnrichedBooks(filters = {}) {
  const params = new URLSearchParams();
  if (filters.category)        params.set("category", filters.category);
  if (filters.language)        params.set("language", filters.language);
  if (filters.available_only)  params.set("available_only", "true");
  const q = params.toString();
  return request(`/catalog/books${q ? `?${q}` : ""}`);
}

export async function getBookDetail(bookId) {
  return request(`/catalog/books/${bookId}`);
}

export async function getCategories() {
  return request("/catalog/categories");
}

export async function getCategoryStats() {
  return request("/catalog/category-stats");
}

// ─── Admin (multipart/form-data pour upload) ────────────────────────────────
export async function adminCreateBook(formData) {
  return request("/catalog/books", { method: "POST", body: formData });
}

export async function adminUpdateBookMetadata(bookId, formData) {
  return request(`/catalog/books/${bookId}/metadata`, { method: "PUT", body: formData });
}

// ─── Admin Web3 (auth par wallet — l'admin signe avec MetaMask) ─────────────
/**
 * Met à jour les métadonnées d'un livre depuis l'interface Web3.
 * @param {string} walletAddress - L'adresse Ethereum du wallet connecté (owner)
 * @param {number} bookId
 * @param {FormData} formData - description, category, language, year, pages, cover
 */
export async function web3AdminUpdateMetadata(walletAddress, bookId, formData) {
  return request(`/catalog/web3/books/${bookId}/metadata`, {
    method: "PUT",
    body: formData,
    headers: {
      "X-Wallet-Address": walletAddress,
    },
  });
}
