import { useState, useEffect, useCallback } from "react";
import { adminCreateBook, getCategories } from "../services/catalogApi";

/**
 * Formulaire admin de création de livre avec :
 * - Drag & drop d'image (avec preview)
 * - Sélecteur de catégorie
 * - Description longue
 * - Année, pages, langue
 *
 * Nécessite que l'utilisateur soit admin (vérifié côté backend).
 */
export default function AdminBookForm({ onSuccess }) {
  const [form, setForm] = useState({
    title: "", author: "", isbn: "",
    description: "", category: "Général", language: "Français",
    year: "", pages: "",
  });
  const [cover,      setCover]      = useState(null);
  const [coverPrev,  setCoverPrev]  = useState(null);
  const [categories, setCategories] = useState([]);
  const [languages,  setLanguages]  = useState([]);
  const [dragOver,   setDragOver]   = useState(false);
  const [loading,    setLoading]    = useState(false);
  const [error,      setError]      = useState(null);

  useEffect(() => {
    getCategories()
      .then((data) => {
        setCategories(data.categories || []);
        setLanguages(data.languages || []);
      })
      .catch(() => {});
  }, []);

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleFile = useCallback((file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Seules les images sont acceptées");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Image trop volumineuse (max 5 Mo)");
      return;
    }
    setCover(file);
    setError(null);
    const reader = new FileReader();
    reader.onload = (e) => setCoverPrev(e.target.result);
    reader.readAsDataURL(file);
  }, []);

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    handleFile(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (v !== "" && v !== null) fd.append(k, v);
      });
      if (cover) fd.append("cover", cover);

      const result = await adminCreateBook(fd);
      setForm({ title: "", author: "", isbn: "", description: "", category: "Général", language: "Français", year: "", pages: "" });
      setCover(null);
      setCoverPrev(null);
      onSuccess?.(`« ${result.title} » ajouté avec succès`, result);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className="admin-book-form" onSubmit={handleSubmit}>
      <h3 className="admin-book-form__title">Ajouter un nouvel ouvrage</h3>
      <p className="admin-book-form__subtitle">
        L'ouvrage sera enregistré sur la blockchain et ses métadonnées en base de données.
      </p>

      <div className="admin-book-form__grid">
        {/* Drag & drop image */}
        <div
          className={`admin-book-form__dropzone ${dragOver ? "is-drag" : ""} ${coverPrev ? "has-image" : ""}`}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => document.getElementById("admin-book-cover-input").click()}
        >
          {coverPrev ? (
            <>
              <img src={coverPrev} alt="Aperçu" className="admin-book-form__preview" />
              <button type="button" className="admin-book-form__remove"
                onClick={(e) => { e.stopPropagation(); setCover(null); setCoverPrev(null); }}>
                Retirer
              </button>
            </>
          ) : (
            <>
              <p className="admin-book-form__dropzone-title">Couverture de l'ouvrage</p>
              <p className="admin-book-form__dropzone-hint">
                Glissez-déposez une image ici, ou cliquez pour parcourir<br/>
                <small>JPG · PNG · WebP — Max 5 Mo</small>
              </p>
            </>
          )}
          <input
            id="admin-book-cover-input"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            style={{ display: "none" }}
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
        </div>

        <div className="admin-book-form__fields">
          <div className="admin-book-form__field">
            <label>Titre *</label>
            <input name="title" value={form.title} onChange={handleChange} required />
          </div>

          <div className="admin-book-form__field">
            <label>Auteur *</label>
            <input name="author" value={form.author} onChange={handleChange} required />
          </div>

          <div className="admin-book-form__field">
            <label>ISBN *</label>
            <input name="isbn" value={form.isbn} onChange={handleChange} required />
          </div>

          <div className="admin-book-form__row">
            <div className="admin-book-form__field">
              <label>Catégorie</label>
              <select name="category" value={form.category} onChange={handleChange}>
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="admin-book-form__field">
              <label>Langue</label>
              <select name="language" value={form.language} onChange={handleChange}>
                {languages.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>
          </div>

          <div className="admin-book-form__row">
            <div className="admin-book-form__field">
              <label>Année</label>
              <input name="year" type="number" value={form.year} onChange={handleChange} placeholder="ex. 2023" />
            </div>
            <div className="admin-book-form__field">
              <label>Pages</label>
              <input name="pages" type="number" value={form.pages} onChange={handleChange} placeholder="ex. 320" />
            </div>
          </div>
        </div>
      </div>

      <div className="admin-book-form__field admin-book-form__field--full">
        <label>Description</label>
        <textarea
          name="description"
          value={form.description}
          onChange={handleChange}
          rows={4}
          placeholder="Présentation détaillée de l'ouvrage…"
        />
      </div>

      {error && <div className="auth-form__error">{error}</div>}

      <button type="submit" className="btn btn--primary" disabled={loading}>
        {loading ? "Enregistrement…" : "Publier l'ouvrage"}
      </button>
    </form>
  );
}
