import { useState } from "react";

export default function MemberRegister({ account, member, registerMember, onSuccess }) {
  const [nom,     setNom]     = useState("");
  const [loading, setLoading] = useState(false);

  if (!account || (member && member.isRegistered)) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!nom.trim()) {
      onSuccess("Veuillez renseigner votre nom complet.", "error");
      return;
    }
    setLoading(true);
    try {
      await registerMember(nom.trim());
      onSuccess("Inscription confirmée. Bienvenue dans notre bibliothèque.", "success");
    } catch (err) {
      const msg = err?.reason || err?.message || String(err);
      onSuccess(`Erreur d'inscription : ${msg}`, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="form-inline">
      <h2 className="form-inline__title">Inscription à la bibliothèque</h2>
      <p className="form-inline__subtitle">
        Devenez membre afin d'accéder aux services d'emprunt et de réservation
      </p>

      <form onSubmit={handleSubmit} className="form-inline__row">
        <input
          className="input"
          type="text"
          placeholder="Nom complet"
          value={nom}
          onChange={(e) => setNom(e.target.value)}
          disabled={loading}
        />
        <button className="btn btn--primary" type="submit" disabled={loading}>
          {loading ? "Inscription en cours" : "Confirmer l'inscription"}
        </button>
      </form>
    </div>
  );
}
