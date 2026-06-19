// Hook unifié — notifications top-right (events blockchain + messages app)
import { useEffect, useState, useCallback, useRef } from "react";

export function useNotifications(contract) {
  const [notifications, setNotifications] = useState([]);
  const idRef = useRef(0);

  const push = useCallback((text, type = "info", duration = 5000) => {
    const id = ++idRef.current;
    setNotifications((prev) => [...prev, { id, text, type }]);
    if (duration > 0) {
      setTimeout(() => {
        setNotifications((prev) => prev.filter((n) => n.id !== id));
      }, duration);
    }
    return id;
  }, []);

  const dismiss = useCallback((id) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const dismissByType = useCallback((type) => {
    setNotifications((prev) => prev.filter((n) => n.type !== type));
  }, []);

  // Écoute des events blockchain
  useEffect(() => {
    if (!contract) return;

    const onBookAdded = (bookId, title, author) => {
      push(`Nouvel ouvrage ajouté au catalogue : « ${title} » par ${author}`, "info");
    };

    const onBookBorrowed = (bookId, borrower) => {
      push(`Ouvrage N° ${Number(bookId)} emprunté par ${borrower.slice(0, 6)}…${borrower.slice(-4)}`, "borrow");
    };

    const onBookReturned = (bookId, borrower) => {
      push(`Ouvrage N° ${Number(bookId)} retourné par ${borrower.slice(0, 6)}…${borrower.slice(-4)}`, "return");
    };

    const onMemberRegistered = (wallet, name) => {
      push(`Nouveau membre inscrit : ${name}`, "member");
    };

    contract.on("BookAdded",        onBookAdded);
    contract.on("BookBorrowed",     onBookBorrowed);
    contract.on("BookReturned",     onBookReturned);
    contract.on("MemberRegistered", onMemberRegistered);

    return () => {
      contract.off("BookAdded",        onBookAdded);
      contract.off("BookBorrowed",     onBookBorrowed);
      contract.off("BookReturned",     onBookReturned);
      contract.off("MemberRegistered", onMemberRegistered);
    };
  }, [contract, push]);

  return { notifications, dismiss, dismissByType, push };
}
