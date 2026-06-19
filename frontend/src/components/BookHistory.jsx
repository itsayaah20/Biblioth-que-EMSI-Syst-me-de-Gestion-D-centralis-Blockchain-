import { useEffect, useState, useCallback } from "react";

export default function BookHistory({ contract }) {
  const [books,          setBooks]          = useState([]);
  const [selectedBookId, setSelectedBookId] = useState(null);
  const [selectedBook,   setSelectedBook]   = useState(null);
  const [history,        setHistory]        = useState([]);
  const [loadingBooks,   setLoadingBooks]   = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const loadBooks = useCallback(async () => {
    if (!contract) return;
    try {
      setLoadingBooks(true);
      const allBooks = await contract.getAllBooks();
      const bookList = allBooks.filter((b) => Number(b.id) > 0);
      setBooks(bookList);
      if (bookList.length > 0) {
        setSelectedBookId(Number(bookList[0].id));
      }
    } catch (err) {
      console.error("Erreur chargement livres :", err);
    } finally {
      setLoadingBooks(false);
    }
  }, [contract]);

  const loadHistory = useCallback(async (bookId) => {
    if (!contract || !bookId) return;
    try {
      setLoadingHistory(true);
      const [bookData, historyData] = await Promise.all([
        contract.getBook(bookId),
        contract.getBookHistory(bookId),
      ]);
      setSelectedBook(bookData);
      setHistory([...historyData]);
    } catch (err) {
      console.error("Erreur chargement historique :", err);
    } finally {
      setLoadingHistory(false);
    }
  }, [contract]);

  useEffect(() => { loadBooks(); }, [loadBooks]);
  useEffect(() => { if (selectedBookId) loadHistory(selectedBookId); }, [selectedBookId, loadHistory]);

  const formatDate = (timestamp) => {
    const ts = Number(timestamp);
    if (!ts) return "—";
    return new Date(ts * 1000).toLocaleDateString("fr-FR", {
      year: "numeric", month: "long", day: "2-digit", hour: "2-digit", minute: "2-digit",
    });
  };

  const formatAddress = (addr) => `${addr.slice(0, 6)}…${addr.slice(-4)}`;

  return (
    <div className="table-container">
      <div className="table-header">
        <div>
          <h2 className="table-header__title">Registre des emprunts</h2>
          <p className="table-header__subtitle">Historique consolidé par ouvrage</p>
        </div>
      </div>

      {loadingBooks ? (
        <p className="empty-state">Chargement du catalogue…</p>
      ) : books.length === 0 ? (
        <p className="empty-state">Aucun ouvrage au catalogue.</p>
      ) : (
        <>
          <div className="form-row mb-md">
            <select
              className="input"
              value={selectedBookId || ""}
              onChange={(e) => setSelectedBookId(Number(e.target.value))}
            >
              {books.map((book) => (
                <option key={Number(book.id)} value={Number(book.id)}>
                  N° {Number(book.id)} — {book.title} (par {book.author})
                </option>
              ))}
            </select>
          </div>

          {selectedBook && (
            <div className="card mb-md" style={{ background: "var(--bg-surface)" }}>
              <h3 className="heading-3">{selectedBook.title}</h3>
              <p className="text-italic text-muted">par {selectedBook.author}</p>
              <p className="text-mono text-muted">ISBN — {selectedBook.isbn}</p>
              <p className="mt-md">
                <span className={`pill ${selectedBook.isAvailable ? "pill--ok" : "pill--alert"}`}>
                  {selectedBook.isAvailable ? "Disponible" : "Emprunté"}
                </span>
              </p>
            </div>
          )}

          <h4 className="heading-section">
            {loadingHistory ? "Chargement…" : `Historique d'emprunt (${history.length})`}
          </h4>

          {!loadingHistory && history.length === 0 ? (
            <p className="empty-state">Aucun emprunt enregistré pour cet ouvrage.</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Emprunteur</th>
                    <th>Date d'emprunt</th>
                    <th>Date de retour</th>
                    <th>Durée</th>
                    <th>Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((record, idx) => {
                    const borrowedDate = new Date(Number(record.borrowedAt) * 1000);
                    const returnedTs   = Number(record.returnedAt);
                    const returnedDate = returnedTs ? new Date(returnedTs * 1000) : null;
                    const duration     = returnedDate
                      ? Math.floor((returnedDate - borrowedDate) / (1000 * 60 * 60 * 24))
                      : null;
                    const isReturned   = returnedTs > 0;

                    return (
                      <tr key={idx}>
                        <td className="cell-mono"><span title={record.borrower}>{formatAddress(record.borrower)}</span></td>
                        <td>{formatDate(record.borrowedAt)}</td>
                        <td>{isReturned ? formatDate(record.returnedAt) : "En cours"}</td>
                        <td>
                          {duration !== null
                            ? duration === 0 ? "Moins d'un jour" : `${duration} jour${duration > 1 ? "s" : ""}`
                            : "En cours"}
                        </td>
                        <td>
                          <span className={`pill ${isReturned ? "pill--ok" : "pill--alert"}`}>
                            {isReturned ? "Retourné" : "En cours"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
