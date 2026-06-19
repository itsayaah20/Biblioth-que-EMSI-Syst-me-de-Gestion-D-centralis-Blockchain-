import { useState, useEffect } from "react";
import { web3AdminUpdateMetadata, coverUrl, getCategories, getBookDetail } from "../services/catalogApi";

const DEFAULT_CATEGORIES = [
  "Roman", "Science", "Histoire", "Programmation",
  "Intelligence Artificielle", "Blockchain", "Cybersécurité",
  "Développement Web", "Mathématiques", "Philosophie", "Général",
];
const DEFAULT_LANGUAGES = ["Français", "Anglais", "Arabe", "Espagnol", "Allemand"];

export default function BookMetadataModal({ book, walletAddress, onClose, onSuccess }) {
  const [description, setDescription] = useState("");
  const [category,    setCategory]    = useState("Général");
  const [language,    setLanguage]    = useState("Français");
  const [year,        setYear]        = useState("");
  const [pages,       setPages]       = useState("");
  const [cover,       setCover]       = useState(null);
  const [coverPrev,   setCoverPrev]   = useState(null);
  const [categories,  setCategories]  = useState(DEFAULT_CATEGORIES);
  const [languages,   setLanguages]   = useState(DEFAULT_LANGUAGES);
  const [loading,     setLoading]     = useState(false);
  const [error,       setError]       = useState(null);
  const [info,        setInfo]        = useState(null);

  // Charger catégories + métadonnées existantes
  useEffect(() => {
    if (!book) return;

    setError(null); setInfo(null);

    // Chargement des catégories (silencieux si échec — on garde les défauts)
    getCategories()
      .then((d) => {
        if (Array.isArray(d?.categories) && d.categories.length) setCategories(d.categories);
        if (Array.isArray(d?.languages)  && d.languages.length)  setLanguages(d.languages);
      })
      .catch(() => {});

    // Chargement des métadonnées existantes
    getBookDetail(Number(book.id))
      .then((detail) => {
        if (!detail) return;
        setDescription(detail.description ?? "");
        setCategory(detail.category ?? "Général");
        setLanguage(detail.language ?? "Français");
        setYear(detail.year ? String(detail.year) : "");
        setPages(detail.pages ? String(detail.pages) : "");
        if (detail.cover_path) {
          setCoverPrev(coverUrl(detail.cover_path));
        }
      })
      .catch((e) => {
        setInfo(`Backend non joignable — vous pouvez quand même remplir les champs (${e.message})`);
      });
  }, [book]);

  // Touche Escape
  useEffect(() => {
    if (!book) return;
    const handle = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [book, onClose]);

  if (!book) return null;

  const handleFile = (file) => {
    if (!file) return;
    if (!file.type?.startsWith("image/")) {
      setError("Seules les images sont acceptées (JPG, PNG, WebP)");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Image trop volumineuse (max 5 Mo)");
      return;
    }
    setError(null);
    setCover(file);
    const reader = new FileReader();
    reader.onload = (ev) => setCoverPrev(ev.target.result);
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!walletAddress) {
      setError("Wallet non connecté.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const fd = new FormData();
      if (description) fd.append("description", description);
      if (category)    fd.append("category", category);
      if (language)    fd.append("language", language);
      if (year)        fd.append("year", year);
      if (pages)       fd.append("pages", pages);
      if (cover)       fd.append("cover", cover);

      await web3AdminUpdateMetadata(walletAddress, Number(book.id), fd);
      onSuccess?.(`Métadonnées de « ${book.title} » mises à jour`, "success");
      onClose();
    } catch (err) {
      setError(err?.message || "Échec de la mise à jour");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="meta-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="meta-modal__header">
          <div>
            <h3 className="meta-modal__title">Couverture & informations</h3>
            <p className="meta-modal__subtitle">
              Ouvrage N° {Number(book.id)} — <em>{book.title}</em>
            </p>
          </div>
          <button type="button" className="meta-modal__close" onClick={onClose} aria-label="Fermer">×</button>
        </header>

        <form onSubmit={handleSubmit} className="meta-modal__form">
          <div className="meta-modal__grid">
            {/* Drag & drop image */}
            <label className={`meta-dropzone ${coverPrev ? "has-image" : ""}`}>
              {coverPrev ? (
                <img src={coverPrev} alt="Aperçu" className="meta-dropzone__preview" />
              ) : (
                <span className="meta-dropzone__hint">
                  Cliquez ou déposez une image<br />
                  <small>JPG · PNG · WebP — max 5 Mo</small>
                </span>
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => handleFile(e.target.files?.[0])}
                style={{ display: "none" }}
              />
            </label>

            {/* Champs */}
            <div className="meta-fields">
              <div className="meta-row">
                <div className="meta-field">
                  <label>Catégorie</label>
                  <select value={category} onChange={(e) => setCategory(e.target.value)}>
                    {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="meta-field">
                  <label>Langue</label>
                  <select value={language} onChange={(e) => setLanguage(e.target.value)}>
                    {languages.map((l) => <option key={l} value={l}>{l}</option>)}
                  </select>
                </div>
              </div>

              <div className="meta-row">
                <div className="meta-field">
                  <label>Année</label>
                  <input
                    type="number"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    placeholder="ex. 2023"
                  />
                </div>
                <div className="meta-field">
                  <label>Pages</label>
                  <input
                    type="number"
                    value={pages}
                    onChange={(e) => setPages(e.target.value)}
                    placeholder="ex. 320"
                  />
                </div>
              </div>

              <div className="meta-field">
                <label>Description</label>
                <textarea
                  rows={5}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Présentation détaillée de l'ouvrage…"
                />
              </div>
            </div>
          </div>

          {info  && <div className="meta-modal__info">{info}</div>}
          {error && <div className="meta-modal__error">{error}</div>}

          <div className="meta-modal__actions">
            <button type="button" className="btn btn--ghost" onClick={onClose} disabled={loading}>
              Annuler
            </button>
            <button type="submit" className="btn btn--primary" disabled={loading}>
              {loading ? "Enregistrement…" : "Enregistrer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
