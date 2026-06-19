import { useEffect } from "react";
import { coverUrl } from "../services/catalogApi";

export default function BookDetailModal({ book, onClose, onAction, actionLabel, actionType = "primary" }) {
  useEffect(() => {
    if (!book) return;
    const handle = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [book, onClose]);

  if (!book) return null;
  const cover = coverUrl(book.cover_path);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="book-detail-modal" onClick={(e) => e.stopPropagation()}>
        <button className="book-detail-modal__close" onClick={onClose} aria-label="Fermer">×</button>

        <div className="book-detail-modal__layout">
          <div className="book-detail-modal__cover-wrap">
            {cover ? (
              <img src={cover} alt={book.title} className="book-detail-modal__cover" />
            ) : (
              <div className="book-detail-modal__cover-placeholder">
                <span>{book.title?.[0]?.toUpperCase() || "?"}</span>
              </div>
            )}
            <span className={`pill ${book.isAvailable ? "pill--ok" : "pill--alert"}`}>
              {book.isAvailable ? "Disponible" : "Emprunté"}
            </span>
          </div>

          <div className="book-detail-modal__info">
            <span className="book-detail-modal__category">{book.category || "Général"}</span>
            <h2 className="book-detail-modal__title">{book.title}</h2>
            <p className="book-detail-modal__author">par <em>{book.author}</em></p>

            <dl className="book-detail-modal__meta">
              <div><dt>ISBN</dt><dd>{book.isbn}</dd></div>
              {book.year     && <div><dt>Année</dt><dd>{book.year}</dd></div>}
              {book.pages    && <div><dt>Pages</dt><dd>{book.pages}</dd></div>}
              {book.language && <div><dt>Langue</dt><dd>{book.language}</dd></div>}
            </dl>

            {book.description && (
              <>
                <h3 className="book-detail-modal__section-title">Description</h3>
                <p className="book-detail-modal__description">{book.description}</p>
              </>
            )}

            {actionLabel && (
              <button className={`btn btn--${actionType}`} onClick={() => onAction?.(book)}>
                {actionLabel}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
