export default function StatsBar({ books, memberCount }) {
  const total     = books.length;
  const available = books.filter((b) => b.isAvailable).length;
  const borrowed  = total - available;

  const stats = [
    { label: "Ouvrages au catalogue", value: total,       variant: "" },
    { label: "Disponibles",            value: available,   variant: "" },
    { label: "Empruntés",              value: borrowed,    variant: "stat-card--burgundy" },
    { label: "Membres inscrits",       value: memberCount, variant: "stat-card--gold" },
  ];

  return (
    <div className="grid-stats">
      {stats.map((s) => (
        <div key={s.label} className={`stat-card ${s.variant}`}>
          <span className="stat-card__value">{s.value}</span>
          <span className="stat-card__label">{s.label}</span>
        </div>
      ))}
    </div>
  );
}
