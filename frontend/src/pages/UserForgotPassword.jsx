import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  requestPasswordReset,
  verifyResetCode,
  resetPassword,
  validatePassword,
} from "../services/userApi";

export default function UserForgotPassword() {
  const navigate = useNavigate();
  const [step,      setStep]      = useState(1);
  const [email,     setEmail]     = useState("");
  const [code,      setCode]      = useState("");
  const [password,  setPassword]  = useState("");
  const [confirm,   setConfirm]   = useState("");
  const [demoCode,  setDemoCode]  = useState(null);
  const [error,     setError]     = useState(null);
  const [loading,   setLoading]   = useState(false);

  // Étape 1 — Demander un code
  const handleRequestCode = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await requestPasswordReset(email);
      // Si le backend tourne en mode démo, il retourne le code dans la réponse
      if (result?.demo_code) setDemoCode(result.demo_code);
      setStep(2);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Étape 2 — Vérifier le code
  const handleVerifyCode = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await verifyResetCode(email, code);
      setStep(3);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Étape 3 — Changer le mot de passe
  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError("Les deux mots de passe ne correspondent pas");
      return;
    }
    setLoading(true);
    try {
      await resetPassword(email, code, password);
      setStep(4);
      setTimeout(() => navigate("/users"), 2500);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const pwdHints = password ? validatePassword(password) : [];

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-card__header">
          <p className="auth-card__institution">École Marocaine des Sciences de l'Ingénieur</p>
          <h1 className="auth-card__title">Réinitialisation du mot de passe</h1>
          <p className="auth-card__subtitle">
            Suivez les trois étapes ci-dessous pour réinitialiser votre mot de passe en toute sécurité
          </p>
        </div>

        <div className="auth-stepper">
          {[
            { n: 1, label: "Adresse e-mail" },
            { n: 2, label: "Code de vérification" },
            { n: 3, label: "Nouveau mot de passe" },
          ].map((s, i, arr) => (
            <div key={s.n} className="auth-stepper__item">
              <div className={`auth-stepper__circle ${step >= s.n ? "auth-stepper__circle--done" : ""}`}>
                {step > s.n ? "✓" : s.n}
              </div>
              <span className={`auth-stepper__label ${step >= s.n ? "auth-stepper__label--active" : ""}`}>
                {s.label}
              </span>
              {i < arr.length - 1 && (
                <div className={`auth-stepper__line ${step > s.n ? "auth-stepper__line--done" : ""}`} />
              )}
            </div>
          ))}
        </div>

        {step === 1 && (
          <form className="auth-form" onSubmit={handleRequestCode}>
            <p className="auth-form__intro">
              Entrez l'adresse e-mail associée à votre compte. Un code de vérification à six chiffres vous sera envoyé.
            </p>
            <div className="auth-form__field">
              <label className="auth-form__label">Adresse e-mail</label>
              <input
                className="auth-form__input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="prenom.nom@emsi-edu.ma"
                required
                autoComplete="email"
              />
            </div>
            {error && <div className="auth-form__error">{error}</div>}
            <button type="submit" className="btn btn--primary auth-form__submit" disabled={loading}>
              {loading ? "Envoi en cours…" : "Envoyer le code"}
            </button>
          </form>
        )}

        {step === 2 && (
          <form className="auth-form" onSubmit={handleVerifyCode}>
            <p className="auth-form__intro">
              Un code à six chiffres a été envoyé à <strong>{email}</strong>.
              Il reste valable 15 minutes.
            </p>

            {demoCode && (
              <div className="auth-form__demo-banner">
                <strong>Mode démonstration backend</strong> — votre code est : <code>{demoCode}</code>
                <small>En production, ce code serait envoyé par e-mail (SendGrid/SMTP configuré dans services/mailer.py)</small>
              </div>
            )}

            <div className="auth-form__field">
              <label className="auth-form__label">Code de vérification</label>
              <input
                className="auth-form__input auth-form__input--code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="000000"
                maxLength={6}
                inputMode="numeric"
                required
              />
            </div>

            {error && <div className="auth-form__error">{error}</div>}

            <button type="submit" className="btn btn--primary auth-form__submit" disabled={loading || code.length !== 6}>
              {loading ? "Vérification…" : "Vérifier le code"}
            </button>

            <button
              type="button"
              className="auth-form__forgot"
              onClick={() => { setStep(1); setCode(""); setError(null); setDemoCode(null); }}
            >
              ← Renvoyer un code
            </button>
          </form>
        )}

        {step === 3 && (
          <form className="auth-form" onSubmit={handleResetPassword}>
            <p className="auth-form__intro">
              Choisissez un nouveau mot de passe respectant les règles de sécurité ci-dessous.
            </p>

            <div className="auth-form__field">
              <label className="auth-form__label">Nouveau mot de passe</label>
              <input
                className="auth-form__input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 8 caractères, Maj/min, @ - _"
                required
                autoComplete="new-password"
              />
              {password && (
                <ul className="auth-form__hints">
                  {[
                    { label: "Au moins 8 caractères",              ok: password.length >= 8 },
                    { label: "Une lettre majuscule",               ok: /[A-Z]/.test(password) },
                    { label: "Une lettre minuscule",               ok: /[a-z]/.test(password) },
                    { label: "Un caractère spécial ( @ , - , _ )", ok: /[@\-_]/.test(password) },
                  ].map((h, i) => (
                    <li key={i} className={`auth-form__hint ${h.ok ? "auth-form__hint--ok" : ""}`}>
                      {h.ok ? "✓" : "○"} {h.label}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="auth-form__field">
              <label className="auth-form__label">Confirmer le mot de passe</label>
              <input
                className="auth-form__input"
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Retapez le mot de passe"
                required
                autoComplete="new-password"
              />
            </div>

            {error && <div className="auth-form__error">{error}</div>}

            <button
              type="submit"
              className="btn btn--primary auth-form__submit"
              disabled={loading || pwdHints.length > 0 || password !== confirm}
            >
              {loading ? "Enregistrement…" : "Réinitialiser mon mot de passe"}
            </button>
          </form>
        )}

        {step === 4 && (
          <div className="auth-success">
            <div className="auth-success__icon">✓</div>
            <h2 className="auth-success__title">Mot de passe réinitialisé</h2>
            <p className="auth-success__text">
              Votre mot de passe a été modifié avec succès. Vous allez être redirigé vers la page de connexion…
            </p>
          </div>
        )}

        <div className="auth-card__footer">
          <Link to="/users" className="auth-card__link">← Retour à la connexion</Link>
          <span style={{ margin: "0 0.6rem", color: "var(--text-faint)" }}>·</span>
          <Link to="/users/home" className="auth-card__link">Accueil</Link>
        </div>
      </div>
    </div>
  );
}
