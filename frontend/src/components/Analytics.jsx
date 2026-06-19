import { useEffect, useState, useCallback, useMemo } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
} from "chart.js";
import { Bar } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

const PALETTE = ["#1a5c1a", "#2d7a2d", "#4a8f4a", "#a47e3b", "#c9a961"];

export default function Analytics({ contract, books }) {
  const [historyData, setHistoryData] = useState([]);
  const [loading,     setLoading]     = useState(true);

  const loadHistory = useCallback(async () => {
    if (!contract || !books.length) return;
    try {
      setLoading(true);
      const results = await Promise.all(
        books.map(async (b) => {
          try {
            const hist = await contract.getBookHistory(b.id);
            return {
              id: Number(b.id),
              title: b.title,
              author: b.author,
              emprunts: hist.length,
              isAvailable: b.isAvailable,
            };
          } catch {
            return { id: Number(b.id), title: b.title, author: b.author, emprunts: 0, isAvailable: b.isAvailable };
          }
        })
      );
      setHistoryData(results);
    } finally {
      setLoading(false);
    }
  }, [contract, books]);

  useEffect(() => { loadHistory(); }, [loadHistory]);

  const available     = books.filter((b) => b.isAvailable).length;
  const borrowed      = books.length - available;
  const total         = available + borrowed;
  const availablePct  = total ? Math.round((available / total) * 100) : 0;
  const borrowedPct   = total ? 100 - availablePct : 0;
  const totalEmprunts = historyData.reduce((s, d) => s + d.emprunts, 0);
  const livresActifs  = historyData.filter((d) => d.emprunts > 0).length;

  const top5 = useMemo(
    () => [...historyData]
      .sort((a, b) => b.emprunts - a.emprunts)
      .slice(0, 5),
    [historyData]
  );

  // Tooltip Chart.js élégant
  const tooltipStyle = {
    backgroundColor: "rgba(26, 22, 18, 0.95)",
    titleFont:       { family: "'EB Garamond', serif", size: 13, weight: "600" },
    bodyFont:        { family: "'EB Garamond', serif", size: 12 },
    titleColor:      "#f4ead5",
    bodyColor:       "#d4c8a8",
    padding:         12,
    cornerRadius:    0,
    borderWidth:     0,
    displayColors:   false,
  };

  // Horizontal Bar chart — Top 5 livres
  const barData = {
    labels: top5.map((d) => d.title),
    datasets: [{
      label:           "Emprunts",
      data:            top5.map((d) => d.emprunts),
      backgroundColor: top5.map((_, i) => PALETTE[i % PALETTE.length]),
      borderWidth:     0,
      borderRadius:    4,
      barPercentage:   0.75,
      categoryPercentage: 0.85,
    }],
  };

  const barOptions = {
    indexAxis: "y",
    responsive: true,
    maintainAspectRatio: false,
    layout: { padding: { top: 6, right: 24, bottom: 0, left: 0 } },
    plugins: {
      legend:  { display: false },
      tooltip: {
        ...tooltipStyle,
        callbacks: {
          title: (items) => top5[items[0].dataIndex]?.title || "",
          label: (ctx)   => {
            const author = top5[ctx.dataIndex]?.author || "";
            return [`${author}`, `${ctx.parsed.x} emprunt${ctx.parsed.x !== 1 ? "s" : ""}`];
          },
        },
      },
    },
    scales: {
      x: {
        grid:   { color: "rgba(164, 126, 59, 0.15)", drawBorder: false, drawTicks: false },
        border: { display: false },
        ticks:  {
          color:    "#a39885",
          font:     { family: "'Inter', sans-serif", size: 10 },
          stepSize: 1,
          padding:  8,
          precision: 0,
        },
        beginAtZero: true,
      },
      y: {
        grid:   { display: false, drawBorder: false },
        border: { display: false },
        ticks:  {
          color: "#3d3d3d",
          font:  { family: "'EB Garamond', serif", size: 13, weight: "500" },
          padding: 10,
          callback: function(value) {
            const label = this.getLabelForValue(value);
            return label.length > 26 ? label.slice(0, 24) + "…" : label;
          },
        },
      },
    },
  };

  return (
    <div>
      <div className="table-header">
        <div>
          <h2 className="table-header__title">Données analytiques</h2>
          <p className="table-header__subtitle">Statistiques d'usage de la bibliothèque</p>
        </div>
        <button className="btn btn--ghost btn--sm" onClick={loadHistory} disabled={loading}>
          {loading ? "Chargement" : "Actualiser"}
        </button>
      </div>

      <div className="grid-stats mb-md">
        <div className="stat-card">
          <span className="stat-card__value">{totalEmprunts}</span>
          <span className="stat-card__label">Emprunts cumulés</span>
        </div>
        <div className="stat-card">
          <span className="stat-card__value">{livresActifs}</span>
          <span className="stat-card__label">Ouvrages actifs</span>
        </div>
        <div className="stat-card stat-card--burgundy">
          <span className="stat-card__value">{books.length ? Math.round((borrowed / books.length) * 100) : 0}%</span>
          <span className="stat-card__label">Taux d'occupation</span>
        </div>
        <div className="stat-card stat-card--gold">
          <span className="stat-card__value">
            {livresActifs ? (totalEmprunts / livresActifs).toFixed(1) : 0}
          </span>
          <span className="stat-card__label">Moyenne par ouvrage</span>
        </div>
      </div>

      <div className="charts-grid">
        {/* Horizontal Bar chart — Top 5 ouvrages */}
        <div className="chart-card">
          <h3 className="chart-card__title">Cinq ouvrages les plus empruntés</h3>
          <div className="hbar-canvas-wrap">
            {loading ? (
              <div className="chart-placeholder">Chargement des données…</div>
            ) : totalEmprunts === 0 ? (
              <div className="chart-placeholder">Aucun emprunt enregistré.</div>
            ) : (
              <Bar data={barData} options={barOptions} />
            )}
          </div>
        </div>

        {/* Progress meter — Disponibilité (CSS pur, infaillible) */}
        <div className="chart-card">
          <h3 className="chart-card__title">Disponibilité du catalogue</h3>
          {total === 0 ? (
            <div className="chart-placeholder">Aucun ouvrage.</div>
          ) : (
            <div className="meter-block">
              <div className="meter-summary">
                <div className="meter-summary__main">
                  <span className="meter-summary__value">{availablePct}<small>%</small></span>
                  <span className="meter-summary__label">du catalogue est disponible</span>
                </div>
                <div className="meter-summary__total">
                  <span>{total}</span>
                  <small>Ouvrages au total</small>
                </div>
              </div>

              <div className="meter-segmented">
                <div
                  className="meter-segmented__fill meter-segmented__fill--green"
                  style={{ width: `${availablePct}%` }}
                >
                  {availablePct >= 12 && <span>{availablePct}%</span>}
                </div>
                <div
                  className="meter-segmented__fill meter-segmented__fill--burgundy"
                  style={{ width: `${borrowedPct}%` }}
                >
                  {borrowedPct >= 12 && <span>{borrowedPct}%</span>}
                </div>
              </div>

              <div className="meter-rows">
                <div className="meter-row">
                  <span className="meter-row__dot meter-row__dot--green"></span>
                  <span className="meter-row__label">Disponibles</span>
                  <span className="meter-row__value">{available}</span>
                </div>
                <div className="meter-row">
                  <span className="meter-row__dot meter-row__dot--burgundy"></span>
                  <span className="meter-row__label">Empruntés</span>
                  <span className="meter-row__value">{borrowed}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="chart-card mt-lg">
        <h3 className="chart-card__title">Détail par ouvrage</h3>
        <div style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>N°</th>
                <th>Titre</th>
                <th>Auteur</th>
                <th>Emprunts</th>
                <th>État</th>
              </tr>
            </thead>
            <tbody>
              {historyData
                .sort((a, b) => b.emprunts - a.emprunts)
                .map((d) => (
                <tr key={d.id}>
                  <td>{d.id}</td>
                  <td className="cell-strong">{d.title}</td>
                  <td className="text-italic">{d.author}</td>
                  <td className="cell-gold">{d.emprunts}</td>
                  <td>
                    <span className={`pill ${d.isAvailable ? "pill--ok" : "pill--alert"}`}>
                      {d.isAvailable ? "Disponible" : "Emprunté"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
