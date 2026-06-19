import { useEffect, useState, useCallback } from "react";

export default function MemberProfile({ contract, account, member, books }) {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadHistory = useCallback(async () => {
    if (!contract || !account || !books.length) return;
    setLoading(true);
    try {
      const allHistory = [];
      await Promise.all(
        books.map(async (book) => {
          try {
            const hist = await contract.getBookHistory(book.id);
            hist.forEach((h) => {
              if (h.borrower.toLowerCase() === account.toLowerCase()) {
                allHistory.push({
                  bookId:     Number(book.id),
                  title:      book.title,
                  author:     book.author,
                  borrowedAt: Number(h.borrowedAt),
                  returnedAt: Number(h.returnedAt),
                });
              }
            });
          } catch {}
        })
      );
      allHistory.sort((a, b) => b.borrowedAt - a.borrowedAt);
      setHistory(allHistory);
    } finally {
      setLoading(false);
    }
  }, [contract, account, books]);

  useEffect(() => { loadHistory(); }, [loadHistory]);

  const formatDate = (ts) => {
    if (!ts) return "—";
    return new Date(ts * 1000).toLocaleDateString("fr-FR", {
      day: "2-digit", month: "long", year: "numeric",
    });
  };

  const duree = (borrow, ret) => {
    if (!ret) return "En cours";
    const d = Math.floor((ret - borrow) / 86400);
    return d === 0 ? "Moins d'un jour" : `${d} jour${d > 1 ? "s" : ""}`;
  };

  if (!member?.isRegistered) return <p className="empty-state">Vous devez être inscrit pour consulter votre profil.</p>;

  const totalEmprunts    = history.length;
  const empruntsTermines = history.filter((h) => h.returnedAt > 0).length;
  const enCours          = totalEmprunts - empruntsTermines;
  const tauxRetour       = totalEmprunts > 0 ? Math.round((empruntsTermines / totalEmprunts) * 100) : 0;

  return (
    <div className="table-container">
      <div className="profile-header">
        <div className="profile-avatar">{member.name.slice(0, 2).toUpperCase()}</div>
        <div>
          <h2 className="profile-name">{member.name}</h2>
          <p className="profile-wallet">{account}</p>
          <span className="pill pill--ok">Membre actif</span>
        </div>
      </div>

      <div className="grid-stats" style={{ marginTop: "2rem" }}>
        <div className="stat-card">
          <span className="stat-card__value">{totalEmprunts}</span>
          <span className="stat-card__label">Emprunts totaux</span>
        </div>
        <div className="stat-card">
          <span className="stat-card__value">{empruntsTermines}</span>
          <span className="stat-card__label">Retournés</span>
        </div>
        <div className="stat-card stat-card--burgundy">
          <span className="stat-card__value">{enCours}</span>
          <span className="stat-card__label">En cours</span>
        </div>
        <div className="stat-card stat-card--gold">
          <span className="stat-card__value">{tauxRetour}%</span>
          <span className="stat-card__label">Taux de retour</span>
        </div>
      </div>

      <h3 className="heading-section mt-lg">Historique personnel</h3>

      {loading ? (
        <p className="empty-state">Chargement de votre historique…</p>
      ) : history.length === 0 ? (
        <p className="empty-state">Aucun emprunt enregistré à votre nom.</p>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Ouvrage</th>
                <th>Auteur</th>
                <th>Emprunté le</th>
                <th>Retourné le</th>
                <th>Durée</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              {history.map((h, i) => (
                <tr key={i}>
                  <td className="cell-strong">N° {h.bookId} — {h.title}</td>
                  <td className="text-italic">{h.author}</td>
                  <td>{formatDate(h.borrowedAt)}</td>
                  <td>{h.returnedAt ? formatDate(h.returnedAt) : "—"}</td>
                  <td>{duree(h.borrowedAt, h.returnedAt)}</td>
                  <td>
                    <span className={`pill ${h.returnedAt ? "pill--ok" : "pill--alert"}`}>
                      {h.returnedAt ? "Retourné" : "En cours"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
