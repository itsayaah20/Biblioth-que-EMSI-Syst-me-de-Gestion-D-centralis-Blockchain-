import { useEffect, useRef } from "react";
import { QRCodeSVG } from "qrcode.react";

export default function BookQRModal({ book, onClose }) {
  const ref = useRef();

  useEffect(() => {
    if (!book) return;
    const handle = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [book, onClose]);

  if (!book) return null;

  const qrData = JSON.stringify({
    id:     Number(book.id),
    title:  book.title,
    author: book.author,
    isbn:   book.isbn,
  });

  const handleDownload = () => {
    const svg  = ref.current.querySelector("svg");
    const xml  = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([xml], { type: "image/svg+xml" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href     = url;
    a.download = `ouvrage_${Number(book.id)}_${book.title.replace(/\s+/g, "_")}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal text-center" onClick={(e) => e.stopPropagation()}>
        <h3 className="modal__title">Code de référence — {book.title}</h3>
        <p className="text-italic text-muted mb-md">{book.author} · ISBN {book.isbn}</p>

        <div ref={ref} className="qr-container">
          <QRCodeSVG
            value={qrData}
            size={200}
            bgColor="#ffffff"
            fgColor="#1a1a1a"
            level="M"
            includeMargin={true}
          />
        </div>

        <p className="text-muted text-italic mt-md mb-md">
          Numérisez ce code afin d'identifier l'ouvrage
        </p>

        <div className="modal__actions" style={{ justifyContent: "center" }}>
          <button className="btn btn--ghost" onClick={onClose}>Fermer</button>
          <button className="btn btn--primary" onClick={handleDownload}>
            Télécharger (SVG)
          </button>
        </div>
      </div>
    </div>
  );
}
