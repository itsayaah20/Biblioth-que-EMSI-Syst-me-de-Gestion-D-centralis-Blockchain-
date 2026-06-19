export default function LandingPage({ account, connectWallet, walletLoading, hasEthereum }) {
  const buttonLabel = account
    ? "Accéder au catalogue"
    : hasEthereum
    ? walletLoading
      ? "Connexion en cours"
      : "Se connecter au portefeuille"
    : "Installer MetaMask";

  return (
    <div className="landing">
      <div className="landing__container">
        <img src="/emsi.png" alt="EMSI" className="landing__logo" />
        <h1 className="landing__title">Bibliothèque EMSI</h1>
        <div className="landing__divider" />
        <p className="landing__subtitle">
          École Marocaine des Sciences de l'Ingénieur
        </p>
        <p className="landing__description">
          Un système de gestion bibliothécaire décentralisé fondé sur la technologie
          blockchain Ethereum. Catalogue numérique, inscriptions, emprunts, retours
          et historique — l'ensemble inscrit de manière immuable et transparente
          dans le registre distribué.
        </p>

        <div className="section-divider">
          <span className="section-divider__label">Accès au système</span>
        </div>

        <div className="landing__action">
          <button
            className="btn btn--primary"
            onClick={connectWallet}
            disabled={walletLoading || !hasEthereum}
          >
            {buttonLabel}
          </button>
        </div>

        <p className="landing__footer">
          Réseau Ganache · Chaîne 1337 · Smart Contract Solidity 0.8.19
        </p>
      </div>
    </div>
  );
}
