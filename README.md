# Library dApp — Système de Gestion de Bibliothèque Décentralisé

Application décentralisée (dApp) de gestion de bibliothèque construite sur la blockchain Ethereum avec Truffle, FastAPI et React.

---

## Description

Cette dApp permet de :
- Consulter le catalogue de livres stocké sur la blockchain Ethereum
- Inscrire des membres (chaque adresse wallet est un membre unique)
- Emprunter et retourner des livres via des transactions blockchain
- Gérer le catalogue en tant qu'administrateur (owner du contrat)

---

## Prérequis

| Outil        | Version minimale | Téléchargement                          |
|--------------|------------------|-----------------------------------------|
| Node.js      | 18+              | https://nodejs.org                      |
| Python       | 3.10+            | https://python.org                      |
| Ganache      | 7+               | https://trufflesuite.com/ganache        |
| MetaMask     | Extension Chrome | https://metamask.io                     |
| Truffle      | 5+               | `npm install -g truffle`                |

---

## Installation complète

### Étape 1 — Cloner et installer les dépendances blockchain

```bash
cd library-dapp
npm install
```

### Étape 2 — Démarrer Ganache

**Option A — Ganache Desktop :**
Ouvrez Ganache Desktop, créez un workspace et assurez-vous que le port est 7545.

**Option B — Ganache CLI :**
```bash
npx ganache --port 7545 --chainId 1337
```

### Étape 3 — Compiler et déployer les smart contracts

```bash
truffle compile
truffle migrate --network development
```

Notez l'adresse du contrat affichée dans la console, par exemple :
```
Contrat LibrarySystem déployé avec succès !
Adresse du contrat : 0xABCDEF...
```

### Étape 4 — Copier l'ABI vers le backend

```bash
# Windows
copy build\contracts\LibrarySystem.json backend\abi\LibrarySystem.json

# Linux / macOS
cp build/contracts/LibrarySystem.json backend/abi/LibrarySystem.json
```

### Étape 5 — Configurer le backend

Éditez `backend/.env` :
```env
GANACHE_URL=http://127.0.0.1:7545
CONTRACT_ADDRESS=<adresse affichée à l'étape 3>
PRIVATE_KEY=<clé privée de accounts[0] visible dans Ganache>
```

Installez les dépendances Python et démarrez l'API :
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

L'API Swagger est accessible sur : http://localhost:8000/docs

### Étape 6 — Configurer et démarrer le frontend

Éditez `frontend/.env` :
```env
VITE_CONTRACT_ADDRESS=<même adresse que backend/.env>
VITE_API_URL=http://localhost:8000
```

```bash
cd frontend
npm install
npm run dev
```

Le frontend est accessible sur : http://localhost:5173

---

## Configuration MetaMask

### Ajouter le réseau Ganache Local

1. Ouvrez MetaMask → cliquez sur le réseau en haut
2. Cliquez sur **Ajouter un réseau** → **Ajouter manuellement**
3. Remplissez :

| Champ           | Valeur                    |
|-----------------|---------------------------|
| Network Name    | Ganache Local             |
| New RPC URL     | http://127.0.0.1:7545     |
| Chain ID        | 1337                      |
| Currency Symbol | ETH                       |

4. Enregistrez et sélectionnez ce réseau.

### Importer le compte Ganache

1. Dans Ganache Desktop, cliquez sur l'icône clé à côté de `accounts[0]`
2. Copiez la **Private Key**
3. Dans MetaMask → **Importer un compte** → collez la clé privée
4. Ce compte sera reconnu comme **owner** du contrat (admin)

---

## Fonctionnalités

| Fonctionnalité      | Rôle requis | Description                                     |
|---------------------|-------------|-------------------------------------------------|
| Voir le catalogue   | Tous        | Liste tous les livres avec leur statut          |
| S'inscrire          | Wallet connecté | Créer un profil membre avec son nom         |
| Emprunter un livre  | Membre inscrit  | Emprunter un livre disponible (1 à la fois) |
| Retourner un livre  | Emprunteur      | Rendre le livre emprunté                    |
| Ajouter un livre    | Owner uniquement | Ajouter un livre au catalogue              |

---

## Architecture technique

```
library-dapp/
├── contracts/LibrarySystem.sol    — Smart contract Solidity (OpenZeppelin)
├── migrations/                    — Scripts de déploiement Truffle
├── test/                          — Tests Mocha/Chai (15+ cas)
├── truffle-config.js              — Configuration réseau Ganache
├── backend/
│   ├── main.py                    — FastAPI + CORS
│   ├── routes/library.py          — Endpoints REST
│   ├── services/blockchain.py     — Connexion Web3.py + contrat
│   └── abi/LibrarySystem.json     — ABI généré par Truffle
└── frontend/
    ├── src/hooks/useContract.js   — Hook MetaMask + Ethers.js
    ├── src/services/api.js        — Client Axios → FastAPI
    ├── src/components/            — BookList, AddBook, MemberRegister
    └── src/App.jsx                — Composant racine + état global
```

---

## Flux utilisateur

```
1. CONNEXION
   Utilisateur clique "Connecter MetaMask"
   → MetaMask demande l'autorisation
   → Le hook useContract détecte l'adresse et vérifie si owner

2. INSCRIPTION
   Si l'adresse n'est pas encore membre
   → Formulaire MemberRegister visible
   → Transaction registerMember() envoyée via FastAPI → blockchain

3. EMPRUNT
   Membre inscrit voit les livres disponibles avec bouton "Emprunter"
   → Clic → FastAPI appelle borrowBook() sur le contrat
   → Le livre passe à isAvailable = false, borrowedBy = adresse membre

4. RETOUR
   Membre voit le bouton "Retourner" sur son livre emprunté
   → Clic → FastAPI appelle returnBook() sur le contrat
   → Le livre repasse à isAvailable = true

5. ADMIN (owner uniquement)
   Le formulaire AddBook est visible pour l'adresse owner
   → Ajout d'un livre via POST /books → addBook() sur le contrat
```

---

## Tests

```bash
# Lancer tous les tests (Ganache doit être démarré)
truffle test

# Résultat attendu : 15+ tests verts
```

---

## Commandes rapides

```bash
# Recompiler + redéployer (reset complet)
truffle migrate --network development --reset

# Backend (depuis le dossier backend/)
uvicorn main:app --reload --port 8000

# Frontend (depuis le dossier frontend/)
npm run dev
```
