/**
 * Barre de filtres par catégorie avec compteurs.
 * Affichage en chips horizontaux scrollables.
 */
export default function CategoryFilter({ stats, activeCategory, onChange }) {
  const total = stats.reduce((sum, s) => sum + s.count, 0);

  return (
    <div className="category-filter">
      <button
        className={`category-chip ${!activeCategory ? "is-active" : ""}`}
        onClick={() => onChange(null)}
      >
        <span>Tous</span>
        <span className="category-chip__count">{total}</span>
      </button>
      {stats.map((s) => (
        <button
          key={s.category}
          className={`category-chip ${activeCategory === s.category ? "is-active" : ""}`}
          onClick={() => onChange(s.category)}
        >
          <span>{s.category}</span>
          <span className="category-chip__count">{s.count}</span>
        </button>
      ))}
    </div>
  );
}
