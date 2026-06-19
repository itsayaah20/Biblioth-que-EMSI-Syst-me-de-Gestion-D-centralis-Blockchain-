import { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  getCurrentSession, logoutUser,
  getMyHistory, userBorrow, userReturn,
} from "../services/userApi";
import { getEnrichedBooks, getCategoryStats } from "../services/catalogApi";
import { useTheme } from "../hooks/useTheme";
import BookCardModern   from "../components/BookCardModern";
import BookDetailModal  from "../components/BookDetailModal";
import CategoryFilter   from "../components/CategoryFilter";

const FILTERS = ["Tous", "Disponibles", "Empruntés"];

export default function UserDashboard() {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();

  const [session,   setSession]   = useState(getCurrentSession());
  const [books,     setBooks]     = useState([]);
  const [member,    setMember]    = useState(null);
  const [history,   setHistory]   = useState([]);
  const [catStats,  setCatStats]  = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [activeTab, setActiveTab] = useState("catalogue");
  const [search,    setSearch]    = useState("");
  const [filter,    setFilter]    = useState("Tous");
  const [category,  setCategory]  = useState(null);
  const [detailBook, setDetailBook] = useState(null);
  const [message,   setMessage]   = useState(null);
  const [actionId,  setActionId]  = useState(null);

  useEffect(() => {
    if (!session) navigate("/users");
  }, [session, navigate]);

  const loadData = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    try {
      const [enriched, historyData, stats] = await Promise.all([
        getEnrichedBooks(),
        getMyHistory(),
        getCategoryStats(),
      ]);
      setBooks(enriched);
      setHistory(historyData || []);
      setCatStats(stats || []);
      // Détecter si l'utilisateur a un emprunt actif depuis les livres enrichis
      const myBorrowed = enriched.find(
        (b) => !b.isAvailable && b.borrowedBy?.toLowerCase() === session.eth_address?.toLowerCase()
      );
      setMember({ hasBorrowedBook: !!myBorrowed, borrowedBookId: myBorrowed?.id || 0 });
    } catch (err) {
      console.error(err);
      if (err.message?.includes("401") || err.message?.includes("Token")) {
        logoutUser();
        navigate("/users");
      }
      setMessage({ text: `Erreur de chargement : ${err.message}`, type: "error" });
    } finally {
      setLoading(false);
    }
  }, [session, navigate]);

  useEffect(() => { loadData(); }, [loadData]);

  const showMessage = (text, type = "success") => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 4500);
  };

  const handleLogout = () => {
    logoutUser();
    navigate("/users");
  };

  const handleBorrow = async (book) => {
    setActionId(Number(book.id));
    try {
      await userBorrow(Number(book.id));
      showMessage(`« ${book.title} » emprunté avec succès. Transaction enregistrée sur la blockchain.`);
      await loadData();
    } catch (err) {
      showMessage(`Échec : ${err.message}`, "error");
    } finally {
      setActionId(null);
    }
  };

  const handleReturn = async (book) => {
    setActionId(Number(book.id));
    try {
      await userReturn(Number(book.id));
      showMessage(`« ${book.title} » retourné. Merci pour votre lecture.`);
      await loadData();
    } catch (err) {
      showMessage(`Échec : ${err.message}`, "error");
    } finally {
      setActionId(null);
    }
  };

  // Filtres
  const livreFiltres = useMemo(() => {
    const q = search.toLowerCase().trim();
    return books.filter((b) => {
      const matchSearch = !q ||
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q) ||
        (b.description || "").toLowerCase().includes(q);
      const matchFilter =
        filter === "Tous" ||
        (filter === "Disponibles" && b.isAvailable) ||
        (filter === "Empruntés"  && !b.isAvailable);
      const matchCategory = !category || b.category === category;
      return matchSearch && matchFilter && matchCategory;
    });
  }, [books, search, filter, category]);

  // Stats — calculées depuis l'historique blockchain
  const totalEmprunts    = history.length;
  const empruntsTermines = history.filter((h) => h.isReturned).length;
  const enCours          = totalEmprunts - empruntsTermines;
  const tauxRetour       = totalEmprunts > 0 ? Math.round((empruntsTermines / totalEmprunts) * 100) : 0;

  const formatDate = (ts) => {
    if (!ts) return "—";
    return new Date(Number(ts) * 1000).toLocaleDateString("fr-FR", {
      day: "2-digit", month: "long", year: "numeric",
    });
  };

  const dureeJours = (debut, fin) => {
    const end = fin || Math.floor(Date.now() / 1000);
    return Math.floor((end - debut) / 86400);
  };

  if (!session) return null;

  const hasActiveBorrow = !!member?.hasBorrowedBook;

  return (
    <div className="app-container">
      <header className="header">
        <div className="header__left">
          <img src="/emsi.png" alt="EMSI" className="header__logo" />
          <div className="header__brand">
            <span className="header__title">Bibliothèque EMSI</span>
            <span className="header__subtitle">Espace Utilisateur</span>
          </div>
        </div>
        <div className="header__right">
          <div className="header__user">
            <span className="header__user-name">{session.name}</span>
            <span className="header__user-email">{session.email}</span>
          </div>
          <button className="btn btn--ghost btn--sm" onClick={toggleTheme}>
            {theme === "dark" ? "Mode clair" : "Mode sombre"}
          </button>
          <button className="btn btn--ghost btn--sm" onClick={handleLogout}>
            Déconnexion
          </button>
        </div>
      </header>

      {message && (
        <div className={`flash flash--${message.type}`}>
          {message.text}
        </div>
      )}

      <main className="main-content">
        <div className="tabs">
          <button
            className={`tab-btn ${activeTab === "catalogue" ? "tab-btn--active" : ""}`}
            onClick={() => setActiveTab("catalogue")}
          >
            Catalogue
          </button>
          <button
            className={`tab-btn ${activeTab === "profil" ? "tab-btn--active" : ""}`}
            onClick={() => setActiveTab("profil")}
          >
            Mon Profil
          </button>
        </div>

        {activeTab === "catalogue" && (
          <>
            <div className="table-header">
              <div>
                <h2 className="table-header__title">Catalogue des ouvrages</h2>
                <p className="table-header__subtitle">
                  Vos emprunts sont enregistrés sur la blockchain et visibles par l'administration
                </p>
              </div>
              <button className="btn btn--ghost btn--sm" onClick={loadData} disabled={loading}>
                {loading ? "Chargement" : "Actualiser"}
              </button>
            </div>

            <div className="toolbar">
              <input
                type="text"
                className="toolbar__search"
                placeholder="Rechercher par titre, auteur, ISBN ou description…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <div className="toolbar__filters">
                {FILTERS.map((f) => (
                  <button
                    key={f}
                    className={`filter-btn ${filter === f ? "filter-btn--active" : ""}`}
                    onClick={() => setFilter(f)}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <CategoryFilter
              stats={catStats}
              activeCategory={category}
              onChange={setCategory}
            />

            {loading ? (
              <p className="empty-state">Chargement du catalogue depuis la blockchain…</p>
            ) : livreFiltres.length === 0 ? (
              <p className="empty-state">Aucun ouvrage ne correspond à votre recherche.</p>
            ) : (
              <div className="books-grid-modern">
                {livreFiltres.map((livre) => {
                  const id = Number(livre.id);
                  const isMyBorrow = !livre.isAvailable &&
                    livre.borrowedBy?.toLowerCase() === session.eth_address?.toLowerCase();
                  const inFlight = actionId === id;
                  const canBorrow = livre.isAvailable && !hasActiveBorrow;
                  return (
                    <BookCardModern
                      key={id}
                      book={livre}
                      onOpenDetail={setDetailBook}
                      onAction={isMyBorrow ? handleReturn : (canBorrow ? handleBorrow : null)}
                      actionLabel={
                        isMyBorrow ? "Retourner" :
                        canBorrow  ? "Emprunter" :
                        livre.isAvailable ? "Emprunt en cours" : "Indisponible"
                      }
                      actionType={isMyBorrow ? "ghost" : "primary"}
                      actionDisabled={!isMyBorrow && !canBorrow}
                      busy={inFlight}
                    />
                  );
                })}
              </div>
            )}

            <BookDetailModal
              book={detailBook}
              onClose={() => setDetailBook(null)}
              onAction={(b) => {
                setDetailBook(null);
                const isMine = !b.isAvailable &&
                  b.borrowedBy?.toLowerCase() === session.eth_address?.toLowerCase();
                if (isMine) handleReturn(b);
                else if (b.isAvailable && !hasActiveBorrow) handleBorrow(b);
              }}
              actionLabel={
                detailBook && !detailBook.isAvailable &&
                detailBook.borrowedBy?.toLowerCase() === session.eth_address?.toLowerCase()
                  ? "Retourner cet ouvrage"
                  : detailBook?.isAvailable && !hasActiveBorrow
                    ? "Emprunter cet ouvrage"
                    : null
              }
            />

            <p className="text-muted text-right" style={{ marginTop: "1rem", fontSize: "0.9rem" }}>
              {livreFiltres.length} / {books.length} ouvrage{books.length !== 1 ? "s" : ""}
            </p>
          </>
        )}

        {activeTab === "profil" && (
          <div className="table-container">
            <div className="profile-header">
              <div className="profile-avatar">{session.name.slice(0, 2).toUpperCase()}</div>
              <div>
                <h2 className="profile-name">{session.name}</h2>
                <p className="profile-wallet">{session.email}</p>
                <p className="profile-wallet" style={{ fontSize: "0.78rem", marginTop: "0.3rem" }}>
                  Adresse blockchain : {session.eth_address}
                </p>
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

            <h3 className="heading-section mt-lg">Historique personnel (blockchain)</h3>

            {history.length === 0 ? (
              <p className="empty-state">
                Aucun emprunt enregistré. Rendez-vous dans le catalogue pour commencer.
              </p>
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
                        <td className="cell-strong">N° {h.bookId} — {h.bookTitle}</td>
                        <td className="text-italic">{h.bookAuthor}</td>
                        <td>{formatDate(h.borrowedAt)}</td>
                        <td>{h.isReturned ? formatDate(h.returnedAt) : "—"}</td>
                        <td>{dureeJours(h.borrowedAt, h.isReturned ? h.returnedAt : null)} jour(s)</td>
                        <td>
                          <span className={`pill ${h.isReturned ? "pill--ok" : "pill--alert"}`}>
                            {h.isReturned ? "Retourné" : "En cours"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
