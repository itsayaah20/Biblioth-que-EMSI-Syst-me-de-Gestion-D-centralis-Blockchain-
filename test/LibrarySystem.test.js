// Tests complets du contrat LibrarySystem — Mocha / Chai via Truffle
const LibrarySystem = artifacts.require("LibrarySystem");

contract("LibrarySystem", (accounts) => {
  const owner    = accounts[0];
  const membre1  = accounts[1];
  const membre2  = accounts[2];
  const inconnu  = accounts[3];

  let instance;

  // Redéployage propre avant chaque test
  beforeEach(async () => {
    instance = await LibrarySystem.new({ from: owner });
  });

  // ─── Helper : ajouter un livre et inscrire un membre ─────────────────────
  async function ajouterLivre(titre = "1984", auteur = "George Orwell", isbn = "978-0451524935") {
    return instance.addBook(titre, auteur, isbn, { from: owner });
  }

  async function inscrireMembre(compte, nom = "Alice Dupont") {
    return instance.registerMember(nom, { from: compte });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // SUITE 1 — Ajout de livres
  // ═══════════════════════════════════════════════════════════════════════════
  describe("Suite 1 — Ajout de livres", () => {
    it("L'owner peut ajouter un livre", async () => {
      const tx = await ajouterLivre();
      assert.ok(tx.receipt.status, "Transaction échouée");
    });

    it("Un non-owner ne peut pas ajouter un livre", async () => {
      try {
        await instance.addBook("Test", "Auteur", "ISBN-000", { from: inconnu });
        assert.fail("Devrait lever une erreur");
      } catch (err) {
        assert.include(err.message, "revert", "Erreur attendue : revert");
      }
    });

    it("Le bookCount s'incrémente correctement", async () => {
      await ajouterLivre("Livre A", "Auteur A", "ISBN-A");
      await ajouterLivre("Livre B", "Auteur B", "ISBN-B");
      const count = await instance.bookCount();
      assert.equal(count.toNumber(), 2, "bookCount devrait être 2");
    });

    it("Les données du livre sont correctement stockées", async () => {
      await ajouterLivre("Dune", "Frank Herbert", "978-0441013593");
      const livre = await instance.getBook(1);
      assert.equal(livre.title,  "Dune",             "Titre incorrect");
      assert.equal(livre.author, "Frank Herbert",     "Auteur incorrect");
      assert.equal(livre.isbn,   "978-0441013593",    "ISBN incorrect");
      assert.equal(livre.isAvailable, true,           "Devrait être disponible");
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // SUITE 2 — Inscription des membres
  // ═══════════════════════════════════════════════════════════════════════════
  describe("Suite 2 — Inscription des membres", () => {
    it("Un utilisateur peut s'inscrire", async () => {
      const tx = await inscrireMembre(membre1, "Alice");
      assert.ok(tx.receipt.status, "Transaction échouée");
    });

    it("Impossible de s'inscrire deux fois", async () => {
      await inscrireMembre(membre1, "Alice");
      try {
        await inscrireMembre(membre1, "Alice Bis");
        assert.fail("Devrait lever une erreur");
      } catch (err) {
        assert.include(err.message, "revert", "Erreur attendue : revert");
      }
    });

    it("Le nom vide est rejeté", async () => {
      try {
        await instance.registerMember("", { from: membre1 });
        assert.fail("Devrait lever une erreur");
      } catch (err) {
        assert.include(err.message, "revert", "Erreur attendue : revert");
      }
    });

    it("Le memberCount s'incrémente", async () => {
      await inscrireMembre(membre1, "Alice");
      await inscrireMembre(membre2, "Bob");
      const count = await instance.memberCount();
      assert.equal(count.toNumber(), 2, "memberCount devrait être 2");
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // SUITE 3 — Emprunt de livres
  // ═══════════════════════════════════════════════════════════════════════════
  describe("Suite 3 — Emprunt de livres", () => {
    beforeEach(async () => {
      await ajouterLivre();
      await inscrireMembre(membre1, "Alice");
      await inscrireMembre(membre2, "Bob");
    });

    it("Un membre peut emprunter un livre disponible", async () => {
      await instance.borrowBook(1, { from: membre1 });
      const livre = await instance.getBook(1);
      assert.equal(livre.isAvailable, false,   "Livre devrait être indisponible");
      assert.equal(livre.borrowedBy,  membre1, "Emprunteur incorrect");
    });

    it("Un non-membre ne peut pas emprunter", async () => {
      try {
        await instance.borrowBook(1, { from: inconnu });
        assert.fail("Devrait lever une erreur");
      } catch (err) {
        assert.include(err.message, "revert", "Erreur attendue : revert");
      }
    });

    it("Impossible d'emprunter un livre déjà emprunté", async () => {
      await instance.borrowBook(1, { from: membre1 });
      try {
        await instance.borrowBook(1, { from: membre2 });
        assert.fail("Devrait lever une erreur");
      } catch (err) {
        assert.include(err.message, "revert", "Erreur attendue : revert");
      }
    });

    it("Un membre ne peut pas emprunter deux livres simultanément", async () => {
      await ajouterLivre("Dune", "Frank Herbert", "ISBN-2");
      await instance.borrowBook(1, { from: membre1 });
      try {
        await instance.borrowBook(2, { from: membre1 });
        assert.fail("Devrait lever une erreur");
      } catch (err) {
        assert.include(err.message, "revert", "Erreur attendue : revert");
      }
    });

    it("Le statut isAvailable passe à false après emprunt", async () => {
      const avantEmprunt = await instance.getBook(1);
      assert.equal(avantEmprunt.isAvailable, true, "Devrait être disponible avant emprunt");
      await instance.borrowBook(1, { from: membre1 });
      const apresEmprunt = await instance.getBook(1);
      assert.equal(apresEmprunt.isAvailable, false, "Devrait être indisponible après emprunt");
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // SUITE 4 — Retour de livres
  // ═══════════════════════════════════════════════════════════════════════════
  describe("Suite 4 — Retour de livres", () => {
    beforeEach(async () => {
      await ajouterLivre();
      await inscrireMembre(membre1, "Alice");
      await inscrireMembre(membre2, "Bob");
      await instance.borrowBook(1, { from: membre1 });
    });

    it("Un membre peut retourner son propre livre", async () => {
      await instance.returnBook(1, { from: membre1 });
      const livre = await instance.getBook(1);
      assert.equal(livre.isAvailable, true, "Livre devrait être disponible après retour");
    });

    it("Impossible de retourner le livre d'un autre membre", async () => {
      try {
        await instance.returnBook(1, { from: membre2 });
        assert.fail("Devrait lever une erreur");
      } catch (err) {
        assert.include(err.message, "revert", "Erreur attendue : revert");
      }
    });

    it("Le statut isAvailable repasse à true après retour", async () => {
      const avantRetour = await instance.getBook(1);
      assert.equal(avantRetour.isAvailable, false, "Devrait être indisponible avant retour");
      await instance.returnBook(1, { from: membre1 });
      const apresRetour = await instance.getBook(1);
      assert.equal(apresRetour.isAvailable, true, "Devrait être disponible après retour");
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // SUITE 5 — Fonctions de lecture
  // ═══════════════════════════════════════════════════════════════════════════
  describe("Suite 5 — Fonctions de lecture", () => {
    beforeEach(async () => {
      await ajouterLivre("1984",            "George Orwell",  "ISBN-1");
      await ajouterLivre("Dune",            "Frank Herbert",  "ISBN-2");
      await ajouterLivre("Le Petit Prince", "Saint-Exupery",  "ISBN-3");
      await inscrireMembre(membre1, "Alice");
      // membre1 emprunte le livre 2
      await instance.borrowBook(2, { from: membre1 });
    });

    it("getAvailableBooks() retourne uniquement les livres disponibles", async () => {
      const ids = await instance.getAvailableBooks();
      const idsNum = ids.map(id => id.toNumber());
      assert.equal(idsNum.length, 2,           "Devrait y avoir 2 livres disponibles");
      assert.include(idsNum, 1, "Livre 1 devrait être disponible");
      assert.include(idsNum, 3, "Livre 3 devrait être disponible");
      assert.notInclude(idsNum, 2, "Livre 2 ne devrait pas être disponible");
    });

    it("getAllBooks() retourne tous les livres (disponibles + empruntés)", async () => {
      const livres = await instance.getAllBooks();
      assert.equal(livres.length, 3, "Devrait retourner 3 livres");
    });

    it("getBook() retourne les bonnes données", async () => {
      const livre = await instance.getBook(1);
      assert.equal(livre.title,  "1984",         "Titre incorrect");
      assert.equal(livre.author, "George Orwell", "Auteur incorrect");
      assert.equal(livre.isbn,   "ISBN-1",        "ISBN incorrect");
    });

    it("getMember() retourne les bonnes données", async () => {
      const membre = await instance.getMember(membre1);
      assert.equal(membre.name,           "Alice",   "Nom incorrect");
      assert.equal(membre.isRegistered,   true,       "Devrait être inscrit");
      assert.equal(membre.hasBorrowedBook, true,      "Devrait avoir un livre emprunté");
      assert.equal(membre.borrowedBookId.toNumber(), 2, "ID du livre emprunté incorrect");
    });
  });
});
