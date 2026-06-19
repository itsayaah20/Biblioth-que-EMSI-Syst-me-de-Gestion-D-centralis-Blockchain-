import { useState, useEffect } from "react";
import { web3AdminUpdateMetadata, getCategories } from "../services/catalogApi";
import { ethers } from "ethers";

const DEFAULT_CATEGORIES = [
  "Roman", "Science", "Histoire", "Programmation",
  "Intelligence Artificielle", "Blockchain", "Cybersécurité",
  "Développement Web", "Mathématiques", "Philosophie", "Général",
];
const DEFAULT_LANGUAGES = ["Français", "Anglais", "Arabe", "Espagnol", "Allemand"];

export default function AddBook({ isOwner, account, contract, addBook, onSuccess }) {
  const [form, setForm] = useState({
    title: "", author: "", isbn: "",
    description: "", category: "Général", language: "Français",
    year: "", pages: "",
  });
  const [cover,      setCover]      = useState(null);
  const [coverPrev,  setCoverPrev]  = useState(null);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [languages,  setLanguages]  = useState(DEFAULT_LANGUAGES);
  const [loading,    setLoading]    = useState(false);

  useEffect(() => {
    getCategories()
      .then((d) => {
        if (Array.isArray(d?.categories) && d.categories.length) setCategories(d.categories);
        if (Array.isArray(d?.languages)  && d.languages.length)  setLanguages(d.languages);
      })
      .catch(() => {});
  }, []);

  if (!isOwner) return null;

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleFile = (file) => {
    if (!file) return;
    if (!file.type?.startsWith("image/")) {
      onSuccess("Seules les images sont acceptées.", "error");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      onSuccess("Image trop volumineuse (max 5 Mo).", "error");
      return;
    }
    setCover(file);
    const reader = new FileReader();
    reader.onload = (ev) => setCoverPrev(ev.target.result);
    reader.readAsDataURL(file);
  };

  const resetForm = () => {
    setForm({
      title: "", author: "", isbn: "",
      description: "", category: "Général", language: "Français",
      year: "", pages: "",
    });
    setCover(null);
    setCoverPrev(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.author.trim() || !form.isbn.trim()) {
      onSuccess("Titre, auteur et ISBN sont obligatoires.", "error");
      return;
    }
    setLoading(true);
    try {
      // 1) Création on-chain via MetaMask
      await addBook(form.title.trim(), form.author.trim(), form.isbn.trim());

      // 2) Récupération du nouvel ID (bookCount)
      let newId = null;
      try {
        const count = await contract.bookCount();
        newId = Number(count);
      } catch (e) {
        console.warn("Impossible de lire bookCount", e);
      }

      // 3) Si on a un ID, on enregistre les métadonnées off-chain
      if (newId && account && (cover || form.description || form.year || form.pages)) {
        try {
          const fd = new FormData();
          if (form.description) fd.append("description", form.description);
          if (form.category)    fd.append("category", form.category);
          if (form.language)    fd.append("language", form.language);
          if (form.year)        fd.append("year", form.year);
          if (form.pages)       fd.append("pages", form.pages);
          if (cover)            fd.append("cover", cover);
          await web3AdminUpdateMetadata(account, newId, fd);
        } catch (metaErr) {
          // Échec metadata ne doit pas casser le succès de l'ajout on-chain
          console.warn("Métadonnées non sauvées (backend indisponible ?) :", metaErr);
          onSuccess(
            `Ouvrage ajouté sur la blockchain. Les métadonnées off-chain n'ont pas pu être enregistrées : ${metaErr.message}`,
            "warn"
          );
          resetForm();
          return;
        }
      }

      resetForm();
      onSuccess(`Ouvrage « ${form.title} » ajouté avec succès.`, "success");
    } catch (err) {
      const msg = err?.reason || err?.message || String(err);
      onSuccess(`Erreur : ${msg}`, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="form-section">
      <h2 className="form-section__title">Acquisition d'un ouvrage</h2>
      <p className="form-section__subtitle">
        Réservé à l'administrateur — Inscription d'un nouveau titre dans le catalogue
      </p>

      <form onSubmit={handleSubmit} className="add-book-form">
        <div className="add-book-form__top">
          {/* Drag & drop image */}
          <label className={`meta-dropzone ${coverPrev ? "has-image" : ""}`}>
            {coverPrev ? (
              <img src={coverPrev} alt="Aperçu" className="meta-dropzone__preview" />
            ) : (
              <span className="meta-dropzone__hint">
                Couverture<br />
                <small>JPG · PNG · WebP<br/>max 5 Mo</small>
              </span>
            )}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => handleFile(e.target.files?.[0])}
              style={{ display: "none" }}
              disabled={loading}
            />
          </label>

          {/* Champs principaux */}
          <div className="add-book-form__fields">
            <div className="meta-field">
              <label>Titre *</label>
              <input
                name="title"
                value={form.title}
                onChange={handleChange}
                placeholder="Titre de l'ouvrage"
                disabled={loading}
              />
            </div>

            <div className="meta-field">
              <label>Auteur *</label>
              <input
                name="author"
                value={form.author}
                onChange={handleChange}
                placeholder="Nom de l'auteur"
                disabled={loading}
              />
            </div>

            <div className="meta-field">
              <label>ISBN *</label>
              <input
                name="isbn"
                value={form.isbn}
                onChange={handleChange}
                placeholder="978-..."
                disabled={loading}
              />
            </div>

            <div className="meta-row">
              <div className="meta-field">
                <label>Catégorie</label>
                <select name="category" value={form.category} onChange={handleChange} disabled={loading}>
                  {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="meta-field">
                <label>Langue</label>
                <select name="language" value={form.language} onChange={handleChange} disabled={loading}>
                  {languages.map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </div>
            </div>

            <div className="meta-row">
              <div className="meta-field">
                <label>Année</label>
                <input
                  name="year"
                  type="number"
                  value={form.year}
                  onChange={handleChange}
                  placeholder="ex. 2023"
                  disabled={loading}
                />
              </div>
              <div className="meta-field">
                <label>Pages</label>
                <input
                  name="pages"
                  type="number"
                  value={form.pages}
                  onChange={handleChange}
                  placeholder="ex. 320"
                  disabled={loading}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="meta-field">
          <label>Description</label>
          <textarea
            name="description"
            value={form.description}
            onChange={handleChange}
            rows={4}
            placeholder="Présentation détaillée de l'ouvrage…"
            disabled={loading}
          />
        </div>

        <button className="btn btn--primary btn--block" type="submit" disabled={loading}>
          {loading ? "Enregistrement en cours…" : "Inscrire l'ouvrage"}
        </button>
      </form>
    </section>
  );
}
