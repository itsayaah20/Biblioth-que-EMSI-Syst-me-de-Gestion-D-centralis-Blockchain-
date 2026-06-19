export default function Header({ account, isOwner, onDisconnect, theme, onToggleTheme }) {
  return (
    <header className="app-header">
      <div className="app-header__left">
        <img src="/emsi.png" alt="EMSI" className="app-header__logo" />
        <div className="app-header__brand">
          <span className="app-header__title">Bibliothèque EMSI</span>
          <span className="app-header__subtitle">Système de gestion décentralisé · Blockchain Ethereum</span>
        </div>
      </div>

      <div className="app-header__right">
        {account && (
          <span className="app-header__address-plain">
            {account.slice(0, 6)}…{account.slice(-4)}
          </span>
        )}
        <button
          className="btn-theme"
          onClick={onToggleTheme}
          aria-label={theme === "dark" ? "Passer au thème clair" : "Passer au thème sombre"}
          title={theme === "dark" ? "Mode clair" : "Mode sombre"}
        >
          <i className={theme === "dark" ? "fa-solid fa-sun" : "fa-solid fa-moon"}></i>
        </button>
        {account && (
          <button className="btn btn--danger btn--sm" onClick={onDisconnect}>
            Déconnexion
          </button>
        )}
      </div>
    </header>
  );
}
