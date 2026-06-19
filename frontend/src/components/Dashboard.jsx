import { useState, lazy, Suspense } from "react";
import AddBook from "./AddBook";
import MemberRegister from "./MemberRegister";
import BookList from "./BookList";
import BookHistory from "./BookHistory";
import MembersList from "./MembersList";
import MemberProfile from "./MemberProfile";

const Analytics = lazy(() => import("./Analytics"));

export default function Dashboard({
  account, member, isOwner, books, memberCount, loading,
  addBook, registerMember, borrowBook, returnBook, reserveBook, cancelReservation,
  updateBookInfo, removeBook, setMemberActive,
  contract, onSuccess,
}) {
  const total       = books.length;
  const available   = books.filter((b) => b.isAvailable).length;
  const borrowed    = total - available;

  const borrowedBook = member?.hasBorrowedBook
    ? books.find((b) => Number(b.id) === Number(member.borrowedBookId))
    : null;

  const buildTabs = () => {
    const tabs = [{ id: "catalogue", label: "Catalogue" }];
    if (member?.isRegistered) tabs.push({ id: "profil", label: "Mon Profil" });
    tabs.push({ id: "stats", label: "Statistiques" });
    if (isOwner) tabs.push({ id: "admin", label: "Administration" });
    return tabs;
  };
  const tabs = buildTabs();
  const [activeTab, setActiveTab] = useState("catalogue");

  // Texte de statut de l'utilisateur
  const statusLine = () => {
    if (!member?.isRegistered) {
      return { text: "Inscription requise pour emprunter", alert: true };
    }
    if (member.hasBorrowedBook) {
      return {
        text: `Ouvrage en cours — N° ${Number(member.borrowedBookId)}${borrowedBook ? ` · ${borrowedBook.title}` : ""}`,
        alert: false,
      };
    }
    return { text: "Aucun emprunt en cours", alert: false };
  };
  const status = statusLine();

  return (
    <div className="dashboard">
      {/* Bannière compacte : identité + stats en une ligne */}
      <section className="welcome-banner">
        <div className="welcome-banner__intro">
          <span className="welcome-banner__greeting">Bibliothèque · Salle de lecture</span>
          <h2 className="welcome-banner__name">
            {member?.isRegistered
              ? member.name
              : isOwner
                ? (import.meta.env.VITE_ADMIN_NAME || "Aya Belkhaouad")
                : "Visiteur"}
          </h2>
          <p className="welcome-banner__role">
            {isOwner ? "Administrateur du contrat" : member?.isRegistered ? "Membre inscrit" : "Non inscrit"}
          </p>
          {isOwner && <span className="welcome-banner__owner">Privilèges administrateur</span>}
          <div className="welcome-banner__status">
            {member?.isRegistered && (
              <span className={`welcome-banner__status-dot ${status.alert ? "welcome-banner__status-dot--alert" : ""}`}></span>
            )}
            <span>{status.text}</span>
          </div>
        </div>

        <div className="welcome-banner__stats">
          <div className="welcome-banner__stat">
            <span className="welcome-banner__stat-value">{total}</span>
            <span className="welcome-banner__stat-label">Ouvrages</span>
          </div>
          <div className="welcome-banner__stat">
            <span className="welcome-banner__stat-value">{available}</span>
            <span className="welcome-banner__stat-label">Disponibles</span>
          </div>
          <div className="welcome-banner__stat welcome-banner__stat--burgundy">
            <span className="welcome-banner__stat-value">{borrowed}</span>
            <span className="welcome-banner__stat-label">Empruntés</span>
          </div>
          <div className="welcome-banner__stat welcome-banner__stat--gold">
            <span className="welcome-banner__stat-value">{memberCount}</span>
            <span className="welcome-banner__stat-label">Membres</span>
          </div>
        </div>
      </section>

      {/* Inscription — affichage en ligne sans container */}
      {account && !member?.isRegistered && (
        <MemberRegister
          account={account}
          member={member}
          registerMember={registerMember}
          onSuccess={onSuccess}
        />
      )}

      {/* Onglets professionnels */}
      <nav className="tabs-bar">
        {tabs.map((t) => (
          <button
            key={t.id}
            className={`tab-pro ${activeTab === t.id ? "tab-pro--active" : ""}`}
            onClick={() => setActiveTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {/* Contenu d'onglet */}
      <div className="tab-content">
        {activeTab === "catalogue" && (
          <BookList
            books={books}
            account={account}
            member={member}
            isOwner={isOwner}
            borrowBook={borrowBook}
            returnBook={returnBook}
            reserveBook={reserveBook}
            cancelReservation={cancelReservation}
            updateBookInfo={updateBookInfo}
            removeBook={removeBook}
            contract={contract}
            onSuccess={onSuccess}
            loading={loading}
          />
        )}

        {activeTab === "profil" && (
          <MemberProfile
            contract={contract}
            account={account}
            member={member}
            books={books}
          />
        )}

        {activeTab === "stats" && (
          <Suspense fallback={<p className="empty-state">Chargement des données analytiques…</p>}>
            <Analytics contract={contract} books={books} />
          </Suspense>
        )}

        {activeTab === "admin" && isOwner && (
          <>
            <AddBook isOwner={isOwner} account={account} contract={contract} addBook={addBook} onSuccess={onSuccess} />
            <MembersList contract={contract} books={books} setMemberActive={setMemberActive} onSuccess={onSuccess} />
            <BookHistory contract={contract} />
          </>
        )}
      </div>
    </div>
  );
}
