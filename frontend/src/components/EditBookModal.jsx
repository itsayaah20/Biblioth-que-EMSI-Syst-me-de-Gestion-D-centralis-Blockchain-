import { useState, useEffect } from "react";

/**
 * Modal d'édition admin d'un livre (title, author, isbn on-chain).
 * Les autres métadonnées (description, catégorie, image) sont éditées via une autre interface.
 */
export default function EditBookModal({ book, onClose, onSave }) {
  const [form, setForm] = useState({ title: "", author: "", isbn: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (book) {
      setForm({
        title:  book.title || "",
        author: book.author || "",
        isbn:   book.isbn || "",
      });
      setError(null);
    }
  }, [book]);

  useEffect(() => {
    if (!book) return;
    const handle = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [book, onClose]);

  if (!book) return null;

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.author.trim() || !form.isbn.trim()) {
      setError("Tous les champs sont requis");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await onSave(Number(book.id), form.title.trim(), form.author.trim(), form.isbn.trim());
      onClose();
    } catch (err) {
      setError(err?.reason || err?.message || String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
        <h3 className="modal__title">Modifier l'ouvrage N° {Number(book.id)}</h3>
        <p className="text-muted text-italic mb-md">
          La modification sera enregistrée sur la blockchain (transaction MetaMask requise).
        </p>

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="auth-form__field">
            <label className="auth-form__label">Titre</label>
            <input
              className="auth-form__input"
              name="title"
              value={form.title}
              onChange={handleChange}
              required
              autoFocus
            />
          </div>
          <div className="auth-form__field">
            <label className="auth-form__label">Auteur</label>
            <input
              className="auth-form__input"
              name="author"
              value={form.author}
              onChange={handleChange}
              required
            />
          </div>
          <div className="auth-form__field">
            <label className="auth-form__label">ISBN</label>
            <input
              className="auth-form__input"
              name="isbn"
              value={form.isbn}
              onChange={handleChange}
              required
            />
          </div>

          {error && <div className="auth-form__error">{error}</div>}

          <div className="modal__actions">
            <button type="button" className="btn btn--ghost" onClick={onClose}>Annuler</button>
            <button type="submit" className="btn btn--primary" disabled={loading}>
              {loading ? "Enregistrement…" : "Enregistrer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
