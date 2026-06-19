// Utilitaire d'export CSV côté client
function toCSV(headers, rows) {
  const escape = (v) => {
    const s = String(v ?? "");
    return s.includes(",") || s.includes('"') || s.includes("\n")
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  };
  const lines = [headers.map(escape).join(",")];
  rows.forEach((row) => lines.push(row.map(escape).join(",")));
  return lines.join("\n");
}

function download(filename, content) {
  const bom = "﻿"; // UTF-8 BOM pour Excel
  const blob = new Blob([bom + content], { type: "text/csv;charset=utf-8;" });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href     = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function formatDate(ts) {
  if (!ts || ts === 0) return "";
  return new Date(Number(ts) * 1000).toLocaleString("fr-FR");
}

export function exportBooksCSV(books) {
  const headers = ["ID", "Titre", "Auteur", "ISBN", "Disponible", "Emprunté par", "Emprunté le"];
  const rows = books.map((b) => [
    Number(b.id),
    b.title,
    b.author,
    b.isbn,
    b.isAvailable ? "Oui" : "Non",
    b.isAvailable ? "" : b.borrowedBy,
    b.isAvailable ? "" : formatDate(b.borrowedAt),
  ]);
  download(`livres_${new Date().toISOString().slice(0, 10)}.csv`, toCSV(headers, rows));
}

export function exportMembersCSV(members, books) {
  const headers = ["Nom", "Wallet", "Inscrit", "Livre emprunté", "ID livre"];
  const rows = members.map((m) => {
    const livre = m.hasBorrowedBook
      ? books.find((b) => Number(b.id) === Number(m.borrowedBookId))
      : null;
    return [
      m.name,
      m.wallet,
      m.isRegistered ? "Oui" : "Non",
      livre ? livre.title : "",
      m.hasBorrowedBook ? Number(m.borrowedBookId) : "",
    ];
  });
  download(`membres_${new Date().toISOString().slice(0, 10)}.csv`, toCSV(headers, rows));
}

export async function exportHistoryCSV(contract, books) {
  const headers = ["Livre ID", "Titre", "Auteur", "Emprunteur", "Emprunté le", "Retourné le", "Durée (jours)", "Statut"];
  const rows = [];

  await Promise.all(
    books.map(async (book) => {
      try {
        const hist = await contract.getBookHistory(book.id);
        hist.forEach((h) => {
          const borrow  = Number(h.borrowedAt);
          const ret     = Number(h.returnedAt);
          const duree   = ret ? Math.floor((ret - borrow) / 86400) : "";
          rows.push([
            Number(book.id),
            book.title,
            book.author,
            h.borrower,
            formatDate(borrow),
            ret ? formatDate(ret) : "En cours",
            duree,
            ret ? "Retourné" : "En cours",
          ]);
        });
      } catch {}
    })
  );

  rows.sort((a, b) => a[0] - b[0]);
  download(`historique_${new Date().toISOString().slice(0, 10)}.csv`, toCSV(headers, rows));
}
