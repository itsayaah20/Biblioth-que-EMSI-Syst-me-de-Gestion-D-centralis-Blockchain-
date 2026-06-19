import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { loginUser, registerUser, validatePassword } from "../services/userApi";

export default function UserLogin() {
  const navigate = useNavigate();
  const [mode,    setMode]    = useState("login");
  const [form,    setForm]    = useState({ name: "", email: "", password: "" });
  const [error,   setError]   = useState(null);
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
    setError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === "register") {
        await registerUser({ name: form.name, email: form.email, password: form.password });
      }
      await loginUser({ email: form.email, password: form.password });
      navigate("/users/dashboard");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const passwordErrors = mode === "register" && form.password
    ? validatePassword(form.password)
    : [];

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-card__header">
          <p className="auth-card__institution">École Marocaine des Sciences de l'Ingénieur</p>
          <h1 className="auth-card__title">Espace Utilisateur</h1>
          <p className="auth-card__subtitle">
            {mode === "login"
              ? "Connectez-vous pour consulter le catalogue et emprunter des ouvrages"
              : "Créez votre compte. Une adresse blockchain unique vous sera attribuée automatiquement."}
          </p>
        </div>

        <div className="auth-card__tabs">
          <button
            className={`auth-card__tab ${mode === "login" ? "auth-card__tab--active" : ""}`}
            onClick={() => { setMode("login"); setError(null); }}
            type="button"
          >
            Connexion
          </button>
          <button
            className={`auth-card__tab ${mode === "register" ? "auth-card__tab--active" : ""}`}
            onClick={() => { setMode("register"); setError(null); }}
            type="button"
          >
            Inscription
          </button>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === "register" && (
            <div className="auth-form__field">
              <label className="auth-form__label">Nom complet</label>
              <input
                className="auth-form__input"
                type="text"
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Prénom Nom"
                required
                autoComplete="name"
              />
            </div>
          )}

          <div className="auth-form__field">
            <label className="auth-form__label">Adresse e-mail</label>
            <input
              className="auth-form__input"
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              placeholder="prenom.nom@emsi-edu.ma"
              required
              autoComplete="email"
            />
          </div>

          <div className="auth-form__field">
            <label className="auth-form__label">Mot de passe</label>
            <input
              className="auth-form__input"
              type="password"
              name="password"
              value={form.password}
              onChange={handleChange}
              placeholder={mode === "register" ? "Min. 8 caractères, Maj/min, @ - _" : "••••••••"}
              required
              autoComplete={mode === "register" ? "new-password" : "current-password"}
            />
            {mode === "register" && form.password && (
              <ul className="auth-form__hints">
                {[
                  { label: "Au moins 8 caractères",                  ok: form.password.length >= 8 },
                  { label: "Une lettre majuscule",                   ok: /[A-Z]/.test(form.password) },
                  { label: "Une lettre minuscule",                   ok: /[a-z]/.test(form.password) },
                  { label: "Un caractère spécial ( @ , - , _ )",     ok: /[@\-_]/.test(form.password) },
                ].map((h, i) => (
                  <li key={i} className={`auth-form__hint ${h.ok ? "auth-form__hint--ok" : ""}`}>
                    {h.ok ? "✓" : "○"} {h.label}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {error && <div className="auth-form__error">{error}</div>}

          <button
            type="submit"
            className="btn btn--primary auth-form__submit"
            disabled={loading || (mode === "register" && passwordErrors.length > 0)}
          >
            {loading ? "Veuillez patienter…" : (mode === "login" ? "Se connecter" : "Créer mon compte")}
          </button>

          {mode === "login" && (
            <Link to="/users/forgot" className="auth-form__forgot">
              Mot de passe oublié ?
            </Link>
          )}
        </form>

        <div className="auth-card__footer">
          <Link to="/users/home" className="auth-card__link">← Retour à l'accueil</Link>
        </div>
      </div>
    </div>
  );
}
