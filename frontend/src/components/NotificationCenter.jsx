const TYPES = {
  success: { label: "Succès" },
  error:   { label: "Erreur" },
  warn:    { label: "Avertissement" },
  info:    { label: "Information" },
  borrow:  { label: "Emprunt" },
  return:  { label: "Retour" },
  member:  { label: "Nouveau membre" },
};

export default function NotificationCenter({ notifications, onDismiss }) {
  if (!notifications.length) return null;

  return (
    <div className="notifications">
      {notifications.map((n) => {
        const cfg = TYPES[n.type] || TYPES.info;
        return (
          <div key={n.id} className={`notification notification--${n.type}`}>
            <div className="notification__body">
              <span className="notification__label">{cfg.label}</span>
              <span className="notification__text">{n.text}</span>
            </div>
            <button
              className="notification__close"
              onClick={() => onDismiss(n.id)}
              aria-label="Fermer la notification"
            >
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>
        );
      })}
    </div>
  );
}
