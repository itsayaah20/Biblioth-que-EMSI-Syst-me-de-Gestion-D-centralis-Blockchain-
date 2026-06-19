export function BookCardSkeleton() {
  return (
    <div className="skel-card">
      <div className="flex-row" style={{ justifyContent: "space-between" }}>
        <div className="skel skel-line--sm" style={{ width: 60 }} />
        <div className="skel skel-line" style={{ width: 80 }} />
      </div>
      <div className="skel skel-line--lg" style={{ marginTop: "0.75rem" }} />
      <div className="skel skel-line" style={{ width: "60%", marginTop: "0.5rem" }} />
      <div className="skel skel-line--sm" style={{ width: "40%", marginTop: "0.3rem" }} />
      <div className="skel skel-block" />
    </div>
  );
}

export function StatsSkeleton() {
  return (
    <div className="grid-stats">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="stat-card">
          <div className="skel" style={{ height: 36, width: 50, margin: "0 auto" }} />
          <div className="skel skel-line--sm" style={{ width: 80, margin: "0.5rem auto 0" }} />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 4 }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex-row" style={{ padding: "0.75rem 0", borderBottom: "1px solid var(--border-light)" }}>
          <div className="skel skel-line" style={{ width: 30 }} />
          <div className="skel skel-line" style={{ width: 120 }} />
          <div className="skel skel-line" style={{ width: 100 }} />
          <div className="skel skel-line" style={{ width: 80 }} />
          <div className="skel skel-line" style={{ width: 100 }} />
        </div>
      ))}
    </div>
  );
}
