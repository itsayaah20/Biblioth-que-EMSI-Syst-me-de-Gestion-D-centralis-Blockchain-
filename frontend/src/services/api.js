// Service API — Toutes les requêtes Axios vers le backend FastAPI
import axios from "axios";

const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

const api = axios.create({ baseURL: BASE_URL });

// ─── Livres ───────────────────────────────────────────────────────────────────

export async function getAllBooks() {
  const { data } = await api.get("/books");
  return data;
}

export async function getAvailableBooks() {
  const { data } = await api.get("/books/available");
  return data;
}

export async function getBook(id) {
  const { data } = await api.get(`/books/${id}`);
  return data;
}

export async function getMember(address) {
  const { data } = await api.get(`/members/${address}`);
  return data;
}
