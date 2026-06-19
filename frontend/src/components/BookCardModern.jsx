import { coverUrl } from "../services/catalogApi";

/**
 * Carte de livre moderne avec couverture, catégorie, et actions.
 * Utilisée à la fois dans le catalogue admin et utilisateur.
 */
export default function BookCardModern({ book, onOpenDetail, onAction, actionLabel, actionType = "primary", actionDisabled = false, busy = false }) {
  const cover = coverUrl(book.cover_path);
  const id    = Number(book.id);

  return (
    <article className="book-card-modern" onClick={() => onOpenDetail?.(book)}>
      <div className="book-card-modern__cover">
        {cover ? (
          <img src={cover} alt={book.title} loading="lazy" />
        ) : (
          <div className="book-card-modern__cover-placeholder">
            <span className="book-card-modern__cover-letter">
              {book.title?.[0]?.toUpperCase() || "?"}
            </span>
          </div>
        )}
        {book.category && (
          <span className="book-card-modern__category">{book.category}</span>
        )}
        <span className={`book-card-modern__status ${book.isAvailable ? "is-ok" : "is-out"}`}>
          {book.isAvailable ? "Disponible" : "Emprunté"}
        </span>
      </div>

      <div className="book-card-modern__body">
        <span className="book-card-modern__id">N° {id}</span>
        <h3 className="book-card-modern__title">{book.title}</h3>
        <p className="book-card-modern__author">{book.author}</p>

        {book.description && (
          <p className="book-card-modern__desc">
            {book.description.length > 110
              ? book.description.slice(0, 108) + "…"
              : book.description}
          </p>
        )}

        <div className="book-card-modern__meta">
          {book.year     && <span>{book.year}</span>}
          {book.pages    && <span>{book.pages} p.</span>}
          {book.language && <span>{book.language}</span>}
        </div>

        {actionLabel && (
          <button
            className={`btn btn--${actionType} btn--block`}
            onClick={(e) => { e.stopPropagation(); onAction?.(book); }}
            disabled={actionDisabled || busy}
          >
            {busy ? "Transaction…" : actionLabel}
          </button>
        )}
      </div>
    </article>
  );
}
