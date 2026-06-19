// Service d'authentification utilisateur (localStorage)
// Note : démo locale uniquement. En production, utiliser un backend sécurisé + bcrypt.

const USERS_KEY    = "lib_users";
const SESSION_KEY  = "lib_session";
const RESET_KEY    = "lib_reset_codes";

// ─── Hash simple (démo — pas sécurisé pour production) ────────────────────────
function hashPassword(password) {
  let hash = 0;
  for (let i = 0; i < password.length; i++) {
    const ch = password.charCodeAt(i);
    hash = ((hash << 5) - hash) + ch;
    hash |= 0;
  }
  return `h_${Math.abs(hash).toString(36)}_${password.length}`;
}

// ─── Validation mot de passe ─────────────────────────────────────────────────
export function validatePassword(password) {
  const errors = [];
  if (password.length < 8) errors.push("Au moins 8 caractères");
  if (!/[A-Z]/.test(password)) errors.push("Au moins une lettre majuscule");
  if (!/[a-z]/.test(password)) errors.push("Au moins une lettre minuscule");
  if (!/[@\-_]/.test(password)) errors.push("Au moins un caractère @ , - ou _");
  return errors;
}

export function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// ─── Gestion des utilisateurs ────────────────────────────────────────────────
function getUsers() {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

export function registerUser({ name, email, password }) {
  if (!name?.trim()) throw new Error("Le nom est requis");
  if (!validateEmail(email)) throw new Error("Adresse e-mail invalide");

  const pwdErrors = validatePassword(password);
  if (pwdErrors.length) throw new Error(`Mot de passe invalide : ${pwdErrors.join(", ")}`);

  const users = getUsers();
  if (users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
    throw new Error("Un compte existe déjà avec cette adresse e-mail");
  }

  const user = {
    id:           Date.now().toString(36),
    name:         name.trim(),
    email:        email.toLowerCase().trim(),
    passwordHash: hashPassword(password),
    createdAt:    Date.now(),
  };
  users.push(user);
  saveUsers(users);
  return { id: user.id, name: user.name, email: user.email };
}

export function loginUser({ email, password }) {
  if (!validateEmail(email)) throw new Error("Adresse e-mail invalide");
  const users = getUsers();
  const user  = users.find((u) => u.email.toLowerCase() === email.toLowerCase().trim());
  if (!user) throw new Error("Aucun compte trouvé avec cette adresse");
  if (user.passwordHash !== hashPassword(password)) throw new Error("Mot de passe incorrect");

  const session = { id: user.id, name: user.name, email: user.email, loggedAt: Date.now() };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export function getCurrentSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
  } catch {
    return null;
  }
}

export function logoutUser() {
  localStorage.removeItem(SESSION_KEY);
}

// ─── Mot de passe oublié — code à 6 chiffres ─────────────────────────────────
function getResetCodes() {
  try {
    return JSON.parse(localStorage.getItem(RESET_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveResetCodes(codes) {
  localStorage.setItem(RESET_KEY, JSON.stringify(codes));
}

/**
 * Étape 1 — Générer un code à 6 chiffres et "l'envoyer par e-mail"
 * (en démo : retourné directement, en prod : envoi via SMTP/SendGrid)
 */
export function requestPasswordReset(email) {
  if (!validateEmail(email)) throw new Error("Adresse e-mail invalide");
  const users = getUsers();
  const user  = users.find((u) => u.email.toLowerCase() === email.toLowerCase().trim());
  if (!user) throw new Error("Aucun compte associé à cette adresse");

  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const codes = getResetCodes();
  codes[user.email] = {
    code,
    expiresAt: Date.now() + 15 * 60 * 1000, // 15 min
    attempts:  0,
  };
  saveResetCodes(codes);

  // En démo, on log + retourne le code. En production : envoi e-mail réel.
  console.log(`[DÉMO] Code de réinitialisation pour ${user.email} : ${code}`);
  return { email: user.email, code };
}

/**
 * Étape 2 — Vérifier le code
 */
export function verifyResetCode(email, code) {
  const codes = getResetCodes();
  const entry = codes[email.toLowerCase().trim()];
  if (!entry) throw new Error("Aucune demande de réinitialisation en cours");
  if (Date.now() > entry.expiresAt) {
    delete codes[email.toLowerCase().trim()];
    saveResetCodes(codes);
    throw new Error("Le code a expiré (validité 15 min). Veuillez recommencer.");
  }
  if (entry.attempts >= 5) {
    delete codes[email.toLowerCase().trim()];
    saveResetCodes(codes);
    throw new Error("Trop de tentatives. Veuillez recommencer la procédure.");
  }
  entry.attempts++;
  saveResetCodes(codes);

  if (entry.code !== code.trim()) throw new Error("Code incorrect");
  return true;
}

/**
 * Étape 3 — Réinitialiser le mot de passe
 */
export function resetPassword(email, code, newPassword) {
  verifyResetCode(email, code);

  const pwdErrors = validatePassword(newPassword);
  if (pwdErrors.length) throw new Error(`Mot de passe invalide : ${pwdErrors.join(", ")}`);

  const users = getUsers();
  const idx   = users.findIndex((u) => u.email.toLowerCase() === email.toLowerCase().trim());
  if (idx === -1) throw new Error("Compte introuvable");

  users[idx].passwordHash = hashPassword(newPassword);
  users[idx].updatedAt    = Date.now();
  saveUsers(users);

  // Invalider le code
  const codes = getResetCodes();
  delete codes[email.toLowerCase().trim()];
  saveResetCodes(codes);

  return true;
}

// ─── Persistance des emprunts utilisateur ────────────────────────────────────
// Pour la démo, on garde une liste d'emprunts locaux par utilisateur
const BORROWS_KEY = "lib_user_borrows";

export function getUserBorrows(userId) {
  try {
    const all = JSON.parse(localStorage.getItem(BORROWS_KEY) || "{}");
    return all[userId] || [];
  } catch {
    return [];
  }
}

export function addUserBorrow(userId, bookId, bookTitle, bookAuthor) {
  const all = JSON.parse(localStorage.getItem(BORROWS_KEY) || "{}");
  if (!all[userId]) all[userId] = [];
  all[userId].push({
    bookId, bookTitle, bookAuthor,
    borrowedAt: Date.now(),
    returnedAt: null,
  });
  localStorage.setItem(BORROWS_KEY, JSON.stringify(all));
}

export function returnUserBorrow(userId, bookId) {
  const all = JSON.parse(localStorage.getItem(BORROWS_KEY) || "{}");
  if (!all[userId]) return;
  const borrow = all[userId].find((b) => b.bookId === bookId && !b.returnedAt);
  if (borrow) {
    borrow.returnedAt = Date.now();
    localStorage.setItem(BORROWS_KEY, JSON.stringify(all));
  }
}
