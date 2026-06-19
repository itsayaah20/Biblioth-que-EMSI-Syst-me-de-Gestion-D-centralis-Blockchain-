# Bibliothèque EMSI – Système de Gestion Décentralisé

Système de gestion de bibliothèque universitaire combinant Web2 et Web3, développé dans le cadre d'un projet académique en 4ᵉ année à l'EMSI (Cybersécurité & Infrastructures Réseaux).

L'application repose sur une architecture hybride : un smart contract Ethereum gère l'intégralité du cycle documentaire (ouvrages, membres, emprunts, retours, réservations, historique), tandis qu'un backend FastAPI et un frontend React offrent une expérience Web2 classique aux utilisateurs, sans qu'ils aient besoin de comprendre ou de manipuler un wallet.

## Sommaire

- [Aperçu](#aperçu)
- [Architecture](#architecture)
- [Stack technique](#stack-technique)
- [Prérequis](#prérequis)
- [Installation](#installation)
- [Configuration MetaMask](#configuration-metamask)
- [Lancement](#lancement)
- [Fonctionnalités](#fonctionnalités)
- [Flux utilisateur](#flux-utilisateur)
- [Structure du projet](#structure-du-projet)
- [Tests](#tests)
- [Commandes rapides](#commandes-rapides)
- [Sécurité](#sécurité)
- [Limites et perspectives](#limites-et-perspectives)
- [Auteurs](#auteurs)
- [Licence](#licence)

## Aperçu

La plateforme propose deux espaces distincts :

- **Espace administrateur (Web3)** — connexion via MetaMask, gestion du catalogue, suivi des membres et des emprunts, génération de QR codes, dashboard analytics, notifications blockchain en temps réel.
- **Espace utilisateur (Web2)** — inscription et connexion par e-mail/mot de passe, consultation du catalogue par catégorie, emprunt en un clic, suivi de l'historique personnel, thème clair/sombre. Aucune référence à MetaMask ou à la blockchain n'est visible côté utilisateur.

Chaque action effectuée côté Web2 (inscription, emprunt, retour) déclenche une transaction blockchain signée par le backend via des fonctions déléguées `*For()`, garantissant que l'administrateur dispose d'une vue complète et certifiée de l'activité, en temps réel.

## Architecture

```
┌─────────────────────┐        ┌─────────────────────┐
│   Frontend Web3      │        │   Frontend Web2       │
│   Administration      │        │   Espace utilisateurs │
│   (React + MetaMask)  │        │   (React)              │
└──────────┬───────────┘        └──────────┬────────────┘
           │ Ethers.js + MetaMask           │ REST + JWT
           ▼                                ▼
┌──────────────────────────────────────────────────────┐
│              Backend FastAPI                            │
│   Auth · OTP · SQLite · Relayer transactionnel           │
└──────────────────────┬───────────────────────────────┘
                        │ Web3.py + clé owner
                        ▼
┌──────────────────────────────────────────────────────┐
│           Smart Contract LibrarySystem.sol               │
│              Ganache (chainId 1337)                      │
└──────────────────────────────────────────────────────┘
```

Le backend agit comme **relayer transactionnel** : il reçoit les requêtes Web2 authentifiées, récupère l'adresse Ethereum dérivée de l'utilisateur, construit et signe la transaction avec la clé owner du contrat, puis émet l'event blockchain correspondant.

## Stack technique

| Couche | Technologie | Version |
|---|---|---|
| Smart Contract | Solidity | 0.8.19 |
| Smart Contract | OpenZeppelin Contracts | 4.9.6 |
| Smart Contract | Truffle | 5.11.5 |
| Smart Contract | Ganache | 7.9 |
| Frontend | React | 18.3.1 |
| Frontend | Vite | 5.4 |
| Frontend | React Router | 6.x |
| Frontend | Ethers.js | 6.13 |
| Frontend | Chart.js / react-chartjs-2 | 4.x / 5.x |
| Frontend | qrcode.react | latest |
| Backend | Python | 3.11 |
| Backend | FastAPI | 0.136 |
| Backend | Uvicorn | 0.47 |
| Backend | Web3.py | 7.16 |
| Backend | SQLAlchemy | 2.0 |
| Backend | bcrypt | 5.0 |
| Backend | python-jose | 3.5 |
| Backend | eth-account | 0.13 |
| Backend | Pydantic | 2.13 |

## Prérequis

| Outil | Version minimale | Téléchargement |
|---|---|---|
| Node.js | 18+ | https://nodejs.org |
| Python | 3.11 | https://python.org |
| Ganache | 7+ | https://trufflesuite.com/ganache |
| MetaMask | Extension navigateur | https://metamask.io |
| Truffle | 5+ | `npm install -g truffle` |
| Git | — | https://git-scm.com |

## Installation

### 1. Cloner le dépôt

```bash
git clone https://github.com/itsayaah20/Biblioth-que-EMSI-Syst-me-de-Gestion-D-centralis-Blockchain-.git
cd Biblioth-que-EMSI-Syst-me-de-Gestion-D-centralis-Blockchain-
npm install
```

### 2. Démarrer Ganache

**Option A — Ganache Desktop :** ouvrez l'application, créez un workspace, vérifiez que le port est `7545`.

**Option B — Ganache CLI :**
```bash
npx ganache --port 7545 --chainId 1337
```

Conservez une des clés privées affichées : elle servira de clé owner pour le backend.

### 3. Compiler et déployer le smart contract

```bash
truffle compile
truffle migrate --network development
```

Notez l'adresse du contrat affichée dans la console, par exemple :
```
Contrat LibrarySystem déployé avec succès !
Adresse du contrat : 0xABCDEF...
```

### 4. Copier l'ABI vers le backend

```bash
# Windows
copy build\contracts\LibrarySystem.json backend\abi\LibrarySystem.json

# Linux / macOS
cp build/contracts/LibrarySystem.json backend/abi/LibrarySystem.json
```

### 5. Configurer le backend

```bash
cd backend
pip install -r requirements.txt --break-system-packages
cp .env.example .env
```

Renseigner dans `backend/.env` :

```env
GANACHE_URL=http://127.0.0.1:7545
CONTRACT_ADDRESS=<adresse retournée par truffle migrate>
PRIVATE_KEY=<clé privée de accounts[0] visible dans Ganache>
JWT_SECRET=<chaîne aléatoire>
SENDGRID_API_KEY=<optionnel en mode démo>
```

### 6. Configurer et installer le frontend

```bash
cd ../frontend
npm install
```

Renseigner dans `frontend/.env` :

```env
VITE_CONTRACT_ADDRESS=<même adresse que backend/.env>
VITE_API_URL=http://localhost:8000
VITE_ADMIN_NAME=<votre nom>
```

## Configuration MetaMask

### Ajouter le réseau Ganache Local

1. Ouvrez MetaMask → cliquez sur le réseau en haut
2. Cliquez sur **Ajouter un réseau** → **Ajouter manuellement**
3. Remplissez :

| Champ | Valeur |
|---|---|
| Network Name | Ganache Local |
| New RPC URL | http://127.0.0.1:7545 |
| Chain ID | 1337 |
| Currency Symbol | ETH |

4. Enregistrez et sélectionnez ce réseau.

### Importer le compte Ganache

1. Dans Ganache Desktop, cliquez sur l'icône clé à côté de `accounts[0]`
2. Copiez la **Private Key**
3. Dans MetaMask → **Importer un compte** → collez la clé privée
4. Ce compte sera reconnu comme **owner** du contrat (admin)

## Lancement

```bash
# Terminal 1 — Ganache (si pas déjà lancé)
npx ganache --port 7545 --chainId 1337

# Terminal 2 — Backend
cd backend
uvicorn main:app --reload --port 8000

# Terminal 3 — Frontend
cd frontend
npm run dev
```

| Service | URL |
|---|---|
| Frontend Web3 (admin) | http://localhost:5173/ |
| Frontend Web2 (utilisateurs) | http://localhost:5173/users |
| API / Swagger | http://localhost:8000/docs |

## Fonctionnalités

| Fonctionnalité | Rôle requis | Description |
|---|---|---|
| Voir le catalogue | Tous | Liste tous les livres avec leur statut |
| S'inscrire | Wallet connecté ou e-mail | Créer un profil membre |
| Emprunter un livre | Membre inscrit | Emprunter un livre disponible (1 à la fois), avec file d'attente FIFO si indisponible |
| Retourner un livre | Emprunteur | Rendre le livre emprunté |
| Ajouter un livre | Owner uniquement | Ajouter un livre au catalogue, avec QR code généré automatiquement |
| Suivre l'historique | Tous | Consulter l'historique personnel ou global des emprunts |

## Flux utilisateur

```
1. CONNEXION
   Administrateur clique "Connecter MetaMask"
   → MetaMask demande l'autorisation
   → Le hook useContract détecte l'adresse et vérifie si owner

2. INSCRIPTION
   Côté Web2 : formulaire e-mail/mot de passe avec vérification OTP
   Côté Web3 : registerMember() envoyé directement depuis MetaMask

3. EMPRUNT
   Utilisateur Web2 clique "Emprunter"
   → Backend vérifie le JWT, récupère l'adresse dérivée
   → Appel borrowBookFor(adresse, bookId) signé par la clé owner
   → Event BookBorrowed émis, dashboard admin rafraîchi en temps réel

4. RETOUR
   Même logique via returnBookFor()
   → Le livre repasse à isAvailable = true
   → La dernière entrée d'historique reçoit returnedAt

5. ADMIN (owner uniquement)
   Formulaire d'ajout de livre visible uniquement pour l'adresse owner
   → addBook() exécuté via MetaMask, confirmation de transaction requise
```

## Structure du projet

```
library-dapp/
├── contracts/
│   └── LibrarySystem.sol          — Smart contract Solidity (OpenZeppelin)
├── migrations/                     — Scripts de déploiement Truffle
├── test/                           — Tests Mocha/Chai
├── truffle-config.js               — Configuration réseau Ganache
├── backend/
│   ├── main.py                     — FastAPI + CORS
│   ├── database.py
│   ├── models.py
│   ├── schemas.py
│   ├── abi/LibrarySystem.json      — ABI généré par Truffle
│   ├── auth/
│   │   └── security.py
│   ├── routes/
│   │   ├── auth.py
│   │   ├── library.py
│   │   ├── library_user.py
│   │   └── catalog.py
│   └── services/
│       ├── blockchain.py           — Connexion Web3.py + contrat
│       ├── catalog.py
│       ├── otp.py
│       └── wallet_factory.py
└── frontend/
    ├── src/
    │   ├── pages/                  — UserHome, UserLogin, UserDashboard...
    │   ├── components/              — BookList, AddBook, MemberRegister...
    │   ├── hooks/
    │   │   └── useContract.js       — Hook MetaMask + Ethers.js
    │   ├── services/
    │   │   └── api.js               — Client Axios → FastAPI
    │   └── styles/
    └── vite.config.js
```

## Tests

```bash
# Ganache doit être démarré au préalable
truffle test
```

## Commandes rapides

```bash
# Recompiler + redéployer (reset complet)
truffle migrate --network development --reset

# Backend (depuis le dossier backend/)
uvicorn main:app --reload --port 8000

# Frontend (depuis le dossier frontend/)
npm run dev
```

## Sécurité

- Mots de passe hachés avec **bcrypt** (12 rounds)
- Sessions **JWT** (HS256, expiration 24h)
- Vérification par **OTP** : code à 6 chiffres, hash SHA-256, expiration 15 min, 5 tentatives max, 3 demandes/heure
- Contrôle d'accès on-chain via les modificateurs Solidity `onlyOwner`, `onlyRegistered`, `bookExists`
- Validation stricte des entrées avec Pydantic côté backend et côté frontend
- Aucune clé privée utilisateur stockée : les adresses Ethereum sont dérivées automatiquement, le wallet reste géré côté MetaMask pour les actions admin
- Bonnes pratiques OWASP Top 10 appliquées (CORS restreint, requêtes paramétrées via l'ORM, anti-énumération sur les endpoints sensibles)

> ⚠️ Le fichier `.env` contenant la clé privée owner ne doit **jamais** être commité. Utilisez `.env.example` comme modèle.

## Limites et perspectives

Ce projet est un prototype académique. Avant un passage en production, plusieurs points restent à renforcer :

- Remplacer le mode OTP de démonstration par une intégration SMTP/SendGrid complète
- Migrer de SQLite vers PostgreSQL pour mieux supporter la concurrence
- Sécuriser la clé owner via un HSM ou un coffre-fort (AWS KMS, HashiCorp Vault)
- Ajouter des tests automatisés plus complets et un monitoring avancé
- Déployer sur un testnet public (Sepolia) pour valider le comportement en conditions réelles

## Auteurs

- **Aya Belkhaouad**
- **Zakaria Rahali**

Encadré par **Dr. Ali Elksimi** — École Marocaine des Sciences de l'Ingénieur (EMSI), filière Cybersécurité & Infrastructures Réseaux, année universitaire 2025–2026.

## Licence

Projet académique réalisé dans le cadre d'un cursus universitaire à l'EMSI. Usage éducatif.