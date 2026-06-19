import { Link, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { getCurrentSession, logoutUser } from "../services/userApi";
import { useTheme } from "../hooks/useTheme";

export default function UserHome() {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const [session, setSession] = useState(getCurrentSession());

  // Re-vérifier la session au montage et à chaque retour sur la page
  useEffect(() => {
    setSession(getCurrentSession());
  }, []);

  const handleLogout = () => {
    logoutUser();
    setSession(null);
  };

  // Heure du jour pour personnaliser le message
  const heure = new Date().getHours();
  let salutation = "Bonsoir";
  if (heure >= 5 && heure < 12)       salutation = "Bonjour";
  else if (heure >= 12 && heure < 18) salutation = "Bon après-midi";

  return (
    <div className="user-home">
      {/* Bandeau supérieur */}
      <header className="user-home__topbar">
        <div className="user-home__topbar-left">
          <img src="/emsi.png" alt="EMSI" className="user-home__logo" />
          <div className="user-home__brand">
            <span className="user-home__brand-name">Bibliothèque EMSI</span>
            <span className="user-home__brand-tag">Espace Utilisateur</span>
          </div>
        </div>
        <div className="user-home__topbar-right">
          <button className="btn btn--ghost btn--sm" onClick={toggleTheme}>
            {theme === "dark" ? "Mode clair" : "Mode sombre"}
          </button>
          {session && (
            <button className="btn btn--ghost btn--sm" onClick={handleLogout}>
              Déconnexion
            </button>
          )}
        </div>
      </header>

      {/* Section principale */}
      <main className="user-home__main">
        <div className="user-home__hero">
          <p className="user-home__eyebrow">École Marocaine des Sciences de l'Ingénieur</p>

          {session ? (
            <>
              <h1 className="user-home__greeting">
                {salutation}, <span className="user-home__name">{session.name}</span>
              </h1>
              <p className="user-home__subtitle">
                Bienvenue dans votre espace personnel de la bibliothèque numérique EMSI.
                Consultez le catalogue, empruntez des ouvrages et suivez votre historique de lecture.
              </p>

              <div className="user-home__actions">
                <Link to="/users/dashboard" className="btn btn--primary btn--lg">
                  Accéder au catalogue
                </Link>
                <Link to="/users/dashboard" className="btn btn--ghost btn--lg">
                  Voir mon profil
                </Link>
              </div>

              <div className="user-home__user-info">
                <div className="user-home__user-row">
                  <span className="user-home__user-label">Compte</span>
                  <span className="user-home__user-value">{session.email}</span>
                </div>
                <div className="user-home__user-row">
                  <span className="user-home__user-label">Adresse blockchain</span>
                  <span className="user-home__user-value user-home__user-value--mono">
                    {session.eth_address}
                  </span>
                </div>
              </div>
            </>
          ) : (
            <>
              <h1 className="user-home__greeting">
                {salutation}, <span className="user-home__name">cher lecteur</span>
              </h1>
              <p className="user-home__subtitle">
                Bienvenue à la bibliothèque numérique de l'École Marocaine des Sciences de l'Ingénieur.
                Connectez-vous pour consulter notre catalogue et emprunter des ouvrages.
              </p>

              <div className="user-home__actions">
                <Link to="/users" className="btn btn--primary btn--lg">
                  Se connecter
                </Link>
                <Link to="/users" className="btn btn--ghost btn--lg">
                  Créer un compte
                </Link>
              </div>
            </>
          )}
        </div>

        {/* Caractéristiques de la bibliothèque */}
        <section className="user-home__features">
          <article className="user-home__feature">
            <h3 className="user-home__feature-title">Catalogue numérique</h3>
            <p className="user-home__feature-text">
              Recherchez parmi tous les ouvrages disponibles par titre, auteur ou ISBN.
              Filtrez selon la disponibilité en temps réel.
            </p>
          </article>

          <article className="user-home__feature">
            <h3 className="user-home__feature-title">Emprunt instantané</h3>
            <p className="user-home__feature-text">
              Empruntez et retournez vos ouvrages en un clic. Chaque opération est
              enregistrée de manière sécurisée et inaltérable.
            </p>
          </article>

          <article className="user-home__feature">
            <h3 className="user-home__feature-title">Historique complet</h3>
            <p className="user-home__feature-text">
              Consultez à tout moment l'historique de vos emprunts, les durées de lecture
              et vos statistiques personnelles.
            </p>
          </article>
        </section>
      </main>

      <footer className="user-home__footer">
        <p>Bibliothèque EMSI · Casablanca · Membre de Honoris United Universities</p>
      </footer>
    </div>
  );
}
