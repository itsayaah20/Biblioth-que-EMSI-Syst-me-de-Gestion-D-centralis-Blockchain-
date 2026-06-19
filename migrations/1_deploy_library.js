// Script de déploiement du contrat LibrarySystem
const LibrarySystem = artifacts.require("LibrarySystem");

module.exports = async function (deployer) {
  // Déploiement du contrat principal
  await deployer.deploy(LibrarySystem);
  const instance = await LibrarySystem.deployed();

  console.log("=================================================");
  console.log("Contrat LibrarySystem déployé avec succès !");
  console.log("Adresse du contrat :", instance.address);
  console.log("=================================================");

  // Livres de démonstration à ajouter après déploiement
  const livresDemo = [
    { titre: "1984",            auteur: "George Orwell",          isbn: "978-0451524935" },
    { titre: "Dune",            auteur: "Frank Herbert",          isbn: "978-0441013593" },
    { titre: "Le Petit Prince", auteur: "Antoine de St-Exupery",  isbn: "978-2070408504" },
  ];

  console.log("\nAjout des livres de démonstration...");
  for (const livre of livresDemo) {
    await instance.addBook(livre.titre, livre.auteur, livre.isbn);
    console.log(`  ✓ Livre ajouté : "${livre.titre}" — ${livre.auteur}`);
  }

  console.log("\nDéploiement terminé. 3 livres de démo disponibles.");
  console.log("=================================================\n");
  console.log("ACTION REQUISE — Mettez à jour vos fichiers .env :");
  console.log("  backend/.env  → CONTRACT_ADDRESS=" + instance.address);
  console.log("  frontend/.env → VITE_CONTRACT_ADDRESS=" + instance.address);
  console.log("=================================================\n");
};
