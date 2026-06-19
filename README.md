# Bibliothèque EMSI – Système de Gestion Décentralisé

Système de gestion de bibliothèque universitaire combinant Web2 et Web3, développé dans le cadre d'un projet académique en 4ᵉ année à l'EMSI (Cybersécurité & Infrastructures Réseaux).

L'application repose sur une architecture hybride : un smart contract Ethereum gère l'intégralité du cycle documentaire (ouvrages, membres, emprunts, retours, réservations, historique), tandis qu'un backend FastAPI et un frontend React offrent une expérience Web2 classique aux utilisateurs, sans qu'ils aient besoin de comprendre ou de manipuler un wallet.

## Sommaire

- [Aperçu](#aperçu)
- [Architecture](#architecture)
- [Stack technique](#stack-technique)
- [Prérequis](#prérequis)
- [Installation](#installation)
- [Lancement](#lancement)
- [Structure du projet](#structure-du-projet)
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

- [Node.js](https://nodejs.org/) 18+
- [Python](https://www.python.org/) 3.11
- [Ganache](https://trufflesuite.com/ganache/) (CLI ou interface graphique)
- [MetaMask](https://metamask.io/) (extension navigateur)
- [Git](https://git-scm.com/)

## Installation

### 1. Cloner le dépôt

```bash
git clone https://github.com/<votre-username>/bibliotheque-emsi-dapp.git
cd bibliotheque-emsi-dapp
```

### 2. Lancer Ganache

```bash
npx ganache --port 7545 --chain.chainId 1337
```

Conservez une des clés privées affichées : elle servira de clé owner pour le backend.

### 3. Compiler et déployer le smart contract

```bash
npx truffle migrate --reset
```

Notez l'adresse du contrat retournée dans la console, elle sera nécessaire à l'étape suivante.

### 4. Configurer MetaMask

- Ajouter un réseau personnalisé : RPC `http://127.0.0.1:7545`, Chain ID `1337`
- Importer un compte Ganache via sa clé privée

### 5. Installer le backend

```bash
cd backend
pip install -r requirements.txt --break-system-packages
cp .env.example .env
```

Renseigner dans `.env` :

```
OWNER_PRIVATE_KEY=<clé privée Ganache>
CONTRACT_ADDRESS=<adresse retournée par truffle migrate>
WEB3_PROVIDER_URL=http://127.0.0.1:7545
JWT_SECRET=<chaîne aléatoire>
SENDGRID_API_KEY=<optionnel en mode démo>
```

### 6. Installer le frontend

```bash
cd ../frontend
npm install
```

## Lancement

```bash
# Terminal 1 — Ganache (si pas déjà lancé)
npx ganache --port 7545 --chain.chainId 1337

# Terminal 2 — Backend
cd backend
uvicorn main:app --reload

# Terminal 3 — Frontend
cd frontend
npm run dev
```

| Service | URL |
|---|---|
| Frontend Web3 (admin) | http://localhost:5173/ |
| Frontend Web2 (utilisateurs) | http://localhost:5173/users |
| API / Swagger | http://localhost:8000/docs |

## Structure du projet

```
bibliotheque-emsi-dapp/
├── contracts/
│   └── LibrarySystem.sol
├── migrations/
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── services/
│   │   └── styles/
│   └── vite.config.js
├── backend/
│   ├── main.py
│   ├── database.py
│   ├── models.py
│   ├── schemas.py
│   ├── auth/
│   │   └── security.py
│   ├── routes/
│   │   ├── auth.py
│   │   ├── library.py
│   │   └── library_user.py
│   ├── services/
│   │   └── blockchain.py
│   └── .env.example
├── truffle-config.js
└── README.md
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
