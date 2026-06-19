import { useState, useMemo, useEffect, useCallback } from "react";
import ConfirmModal from "./ConfirmModal";
import BookQRModal from "./BookQRModal";
import EditBookModal from "./EditBookModal";
import BookMetadataModal from "./BookMetadataModal";
import { BookCardSkeleton } from "./Skeleton";

const FILTERS = [
  { id: "Tous",        label: "Tous les ouvrages" },
  { id: "Disponibles", label: "Disponibles" },
  { id: "Empruntés",   label: "Empruntés" },
];

export default function BookList({ books, account, member, isOwner, borrowBook, returnBook, reserveBook, cancelReservation, updateBookInfo, removeBook, contract, onSuccess, loading }) {
  const [loadingId,     setLoadingId]     = useState(null);
  const [search,        setSearch]        = useState("");
  const [filter,        setFilter]        = useState("Tous");
  const [modal,         setModal]         = useState(null);
  const [qrBook,        setQrBook]        = useState(null);
  const [editBook,      setEditBook]      = useState(null);
  const [metaBook,      setMetaBook]      = useState(null);
  const [removeTarget,  setRemoveTarget]  = useState(null);
  const [reservations,  setReservations]  = useState({});
  const [myReservation, setMyReservation] = useState(0);

  const loadReservations = useCallback(async () => {
    if (!contract || !books.length) return;
    try {
      const res = await Promise.all(
        books.map(async (b) => {
          const queue = await contract.getReservations(b.id);
          return [Number(b.id), queue.map((a) => a.toLowerCase())];
        })
      );
      setReservations(Object.fromEntries(res));

      if (account) {
        const myRes = await contract.getMemberReservation(account);
        setMyReservation(Number(myRes));
      }
    } catch (err) {
      console.error("Erreur chargement réservations :", err);
    }
  }, [contract, books, account]);

  useEffect(() => { loadReservations(); }, [loadReservations]);

  const peutEmprunter = (livre) => {
    const queue = reservations[Number(livre.id)] || [];
    const firstInQueue = queue[0];
    if (!livre.isAvailable) return false;
    if (!account || !member?.isRegistered || member?.hasBorrowedBook) return false;
    if (queue.length > 0 && firstInQueue !== account.toLowerCase()) return false;
    return true;
  };

  const peutRetourner = (livre) =>
    !livre.isAvailable && account &&
    livre.borrowedBy?.toLowerCase() === account?.toLowerCase();

  const peutReserver = (livre) => {
    if (livre.isAvailable) return false;
    if (!account || !member?.isRegistered || member?.hasBorrowedBook) return false;
    if (livre.borrowedBy?.toLowerCase() === account?.toLowerCase()) return false;
    if (myReservation !== 0) return false;
    const queue = reservations[Number(livre.id)] || [];
    return !queue.includes(account.toLowerCase());
  };

  const peutAnnulerReservation = (livre) => myReservation === Number(livre.id);

  const ouvrirModal = (livre, action) => setModal({ livre, action });
  const fermerModal = () => setModal(null);

  const confirmerAction = async () => {
    if (!modal) return;
    const { livre, action } = modal;
    fermerModal();
    setLoadingId(livre.id);
    try {
      if (action === "borrow") {
        await borrowBook(livre.id);
        onSuccess(`Emprunt confirmé pour "${livre.title}".`, "success");
      } else if (action === "return") {
        await returnBook(livre.id);
        onSuccess(`Retour enregistré pour "${livre.title}".`, "success");
      } else if (action === "reserve") {
        await reserveBook(livre.id);
        onSuccess(`Réservation confirmée pour "${livre.title}".`, "success");
      } else if (action === "cancel") {
        await cancelReservation(livre.id);
        onSuccess(`Réservation annulée.`, "success");
      }
      await loadReservations();
    } catch (err) {
      const msg = err?.reason || err?.message || String(err);
      onSuccess(`Erreur : ${msg}`, "error");
    } finally {
      setLoadingId(null);
    }
  };

  // ─── Actions Admin (Edit / Delete) ─────────────────────────────────────
  const handleSaveEdit = async (bookId, title, author, isbn) => {
    await updateBookInfo(bookId, title, author, isbn);
    onSuccess(`Ouvrage N° ${bookId} mis à jour`, "success");
  };

  const handleConfirmRemove = async () => {
    if (!removeTarget) return;
    const livre = removeTarget;
    setRemoveTarget(null);
    setLoadingId(livre.id);
    try {
      await removeBook(livre.id);
      onSuccess(`« ${livre.title} » retiré du catalogue`, "success");
    } catch (err) {
      const msg = err?.reason || err?.message || String(err);
      onSuccess(`Suppression refusée : ${msg}`, "error");
    } finally {
      setLoadingId(null);
    }
  };

  const livreFiltres = useMemo(() => {
    const q = search.toLowerCase();
    return books.filter((b) => {
      // Masquer les livres "retirés" (marqueur 0xdEaD)
      if (b.borrowedBy?.toLowerCase() === "0x000000000000000000000000000000000000dead") return false;
      const matchSearch = !q ||
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q);
      const matchFilter =
        filter === "Tous" ||
        (filter === "Disponibles" && b.isAvailable) ||
        (filter === "Empruntés"  && !b.isAvailable);
      return matchSearch && matchFilter;
    });
  }, [books, search, filter]);

  const MODAL_CONFIG = {
    borrow:  { title: "Confirmation d'emprunt",     confirm: "Emprunter", danger: false },
    return:  { title: "Confirmation de retour",     confirm: "Retourner", danger: false },
    reserve: { title: "Confirmation de réservation", confirm: "Réserver",  danger: false },
    cancel:  { title: "Annulation de réservation",  confirm: "Annuler",   danger: true },
  };

  const MODAL_MSG = {
    borrow:  (l) => `Confirmez-vous l'emprunt de l'ouvrage « ${l.title} » de ${l.author} ?`,
    return:  (l) => `Confirmez-vous le retour de l'ouvrage « ${l.title} » ? L'opération sera inscrite sur la blockchain.`,
    reserve: (l) => `Souhaitez-vous vous inscrire dans la file d'attente pour « ${l.title} » ?`,
    cancel:  (l) => `Confirmez-vous l'annulation de votre réservation pour « ${l.title} » ?`,
  };

  if (loading) {
    return (
      <div className="grid-books">
        {[1, 2, 3, 4, 5, 6].map((i) => <BookCardSkeleton key={i} />)}
      </div>
    );
  }

  if (!books.length) {
    return <p className="empty-state">Le catalogue est actuellement vide.</p>;
  }

  return (
    <div>
      <BookQRModal book={qrBook} onClose={() => setQrBook(null)} />
      <EditBookModal
        book={editBook}
        onClose={() => setEditBook(null)}
        onSave={handleSaveEdit}
      />
      <BookMetadataModal
        book={metaBook}
        walletAddress={account}
        onClose={() => setMetaBook(null)}
        onSuccess={onSuccess}
      />
      <ConfirmModal
        isOpen={!!removeTarget}
        title="Retirer l'ouvrage du catalogue"
        message={removeTarget ? `Voulez-vous vraiment supprimer « ${removeTarget.title} » du catalogue ? Cette action est définitive et inscrite sur la blockchain.` : ""}
        confirmLabel="Supprimer"
        danger={true}
        onConfirm={handleConfirmRemove}
        onCancel={() => setRemoveTarget(null)}
      />
      <ConfirmModal
        isOpen={!!modal}
        title={modal ? MODAL_CONFIG[modal.action].title : ""}
        message={modal ? MODAL_MSG[modal.action](modal.livre) : ""}
        confirmLabel={modal ? MODAL_CONFIG[modal.action].confirm : ""}
        danger={modal ? MODAL_CONFIG[modal.action].danger : false}
        onConfirm={confirmerAction}
        onCancel={fermerModal}
      />

      <div className="catalogue-toolbar">
        <input
          className="search-input"
          type="text"
          placeholder="Rechercher par titre, auteur ou ISBN"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="filter-group">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              className={`filter-btn ${filter === f.id ? "filter-btn--active" : ""}`}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {livreFiltres.length === 0 ? (
        <p className="empty-state">Aucun ouvrage ne correspond à votre recherche.</p>
      ) : (
        <div className="grid-books">
          {livreFiltres.map((livre) => {
            const queue = reservations[Number(livre.id)] || [];
            return (
              <div key={livre.id} className={`book-card ${livre.isAvailable ? "" : "book-card--borrowed"}`}>
                <div className="book-card__header">
                  <span className="book-card__ref">Cote N° {String(Number(livre.id)).padStart(3, "0")}</span>
                  <span className={`book-card__status ${livre.isAvailable ? "book-card__status--available" : "book-card__status--borrowed"}`}>
                    {livre.isAvailable ? "Disponible" : "Emprunté"}
                  </span>
                </div>

                <h3 className="book-card__title">{livre.title}</h3>
                <p className="book-card__author">par {livre.author}</p>
                <p className="book-card__isbn">ISBN — {livre.isbn}</p>

                {!livre.isAvailable && livre.borrowedBy && (
                  <p className="book-card__info">
                    Emprunteur : <span className="book-card__borrower">{livre.borrowedBy.slice(0, 6)}…{livre.borrowedBy.slice(-4)}</span>
                  </p>
                )}

                {queue.length > 0 && (
                  <p className="book-card__reservation">
                    File d'attente — <strong>{queue.length}</strong> demande{queue.length > 1 ? "s" : ""}
                  </p>
                )}

                <div className="book-card__qr-row">
                  <button
                    className="book-card__qr-btn"
                    onClick={() => setQrBook(livre)}
                    title="Voir le QR Code de l'ouvrage"
                  >
                    QR Code
                  </button>
                  {isOwner && (
                    <>
                      <button
                        className="book-card__qr-btn"
                        onClick={() => setMetaBook(livre)}
                        disabled={loadingId === livre.id}
                        title="Modifier la couverture, la catégorie et la description"
                      >
                        Couverture
                      </button>
                      <button
                        className="book-card__qr-btn"
                        onClick={() => setEditBook(livre)}
                        disabled={loadingId === livre.id}
                        title="Modifier titre / auteur / ISBN (blockchain)"
                      >
                        Modifier
                      </button>
                      <button
                        className="book-card__qr-btn book-card__qr-btn--danger"
                        onClick={() => setRemoveTarget(livre)}
                        disabled={loadingId === livre.id || !livre.isAvailable}
                        title={!livre.isAvailable ? "Livre emprunté — retour requis avant suppression" : "Retirer du catalogue"}
                      >
                        Supprimer
                      </button>
                    </>
                  )}
                </div>

                <div className="book-card__actions">
                  {peutEmprunter(livre) && (
                    <button className="btn btn--primary btn--sm" onClick={() => ouvrirModal(livre, "borrow")} disabled={loadingId === livre.id}>
                      {loadingId === livre.id ? "Patientez" : "Emprunter"}
                    </button>
                  )}
                  {peutRetourner(livre) && (
                    <button className="btn btn--primary btn--sm" onClick={() => ouvrirModal(livre, "return")} disabled={loadingId === livre.id}>
                      {loadingId === livre.id ? "Patientez" : "Retourner"}
                    </button>
                  )}
                  {peutReserver(livre) && (
                    <button className="btn btn--gold btn--sm" onClick={() => ouvrirModal(livre, "reserve")} disabled={loadingId === livre.id}>
                      {loadingId === livre.id ? "Patientez" : "Réserver"}
                    </button>
                  )}
                  {peutAnnulerReservation(livre) && (
                    <button className="btn btn--danger btn--sm" onClick={() => ouvrirModal(livre, "cancel")} disabled={loadingId === livre.id}>
                      {loadingId === livre.id ? "Patientez" : "Annuler"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="catalogue-counter">
        {livreFiltres.length} ouvrage{livreFiltres.length > 1 ? "s" : ""} affiché{livreFiltres.length > 1 ? "s" : ""} sur {books.length} au total
      </p>
    </div>
  );
}
