import { useEffect, useState, useCallback } from "react";
import { exportMembersCSV, exportHistoryCSV } from "../utils/exportCSV";
import ConfirmModal from "./ConfirmModal";

export default function MembersList({ contract, books, setMemberActive, onSuccess }) {
  const [members,  setMembers]  = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState(null);
  const [busyAddr, setBusyAddr] = useState(null);
  const [confirm,  setConfirm]  = useState(null); // { member, action: "deactivate"|"reactivate" }

  const loadMembers = useCallback(async () => {
    if (!contract) return;
    try {
      setLoading(true);
      setError(null);

      const filter = contract.filters.MemberRegistered();
      const events = await contract.queryFilter(filter, 0, "latest");

      const seen = new Set();
      const wallets = events
        .map((e) => e.args[0])
        .filter((addr) => {
          if (seen.has(addr)) return false;
          seen.add(addr);
          return true;
        });

      const memberData = await Promise.all(
        wallets.map(async (addr) => {
          const m = await contract.getMember(addr);
          // ethers v6 : Result est array-like, on accède aux champs par nom OU index
          return {
            wallet:          addr,
            name:            m.name            ?? m[1] ?? "",
            isRegistered:    m.isRegistered    ?? m[2] ?? false,
            borrowedBookId:  m.borrowedBookId  ?? m[3] ?? 0n,
            hasBorrowedBook: m.hasBorrowedBook ?? m[4] ?? false,
          };
        })
      );

      // On garde tous ceux qui ont un nom non vide (actifs ET désactivés pour pouvoir les réactiver)
      setMembers(memberData.filter((m) => m.name && m.name.length > 0));
    } catch (err) {
      console.error("Erreur chargement membres :", err);
      setError("Impossible de charger la liste des membres.");
    } finally {
      setLoading(false);
    }
  }, [contract]);

  useEffect(() => { loadMembers(); }, [loadMembers]);

  const getBorrowedTitle = (m) => {
    if (!m.hasBorrowedBook) return null;
    const id = Number(m.borrowedBookId);
    const book = books.find((b) => Number(b.id) === id);
    return book ? `N° ${id} — ${book.title}` : `N° ${id}`;
  };

  const formatAddr = (addr) => `${addr.slice(0, 6)}…${addr.slice(-4)}`;

  const handleConfirm = async () => {
    if (!confirm || !setMemberActive) return;
    const { member: m, action } = confirm;
    setConfirm(null);
    setBusyAddr(m.wallet);
    try {
      await setMemberActive(m.wallet, action === "reactivate");
      onSuccess?.(
        action === "reactivate"
          ? `« ${m.name} » a été réactivé`
          : `« ${m.name} » a été désactivé`,
        "success"
      );
      await loadMembers();
    } catch (err) {
      const msg = err?.reason || err?.message || String(err);
      onSuccess?.(`Action refusée : ${msg}`, "error");
    } finally {
      setBusyAddr(null);
    }
  };

  return (
    <div className="table-container">
      <ConfirmModal
        isOpen={!!confirm}
        title={confirm?.action === "reactivate" ? "Réactiver le membre" : "Désactiver le membre"}
        message={
          confirm
            ? confirm.action === "reactivate"
              ? `Réactiver le compte de « ${confirm.member.name} » ? Il pourra à nouveau emprunter des ouvrages.`
              : `Désactiver le compte de « ${confirm.member.name} » ? Il ne pourra plus emprunter d'ouvrages tant qu'il n'est pas réactivé.`
            : ""
        }
        confirmLabel={confirm?.action === "reactivate" ? "Réactiver" : "Désactiver"}
        danger={confirm?.action !== "reactivate"}
        onConfirm={handleConfirm}
        onCancel={() => setConfirm(null)}
      />

      <div className="table-header">
        <div>
          <h2 className="table-header__title">Registre des membres</h2>
          {!loading && (
            <p className="table-header__subtitle">
              {members.length} membre{members.length > 1 ? "s" : ""} référencé{members.length > 1 ? "s" : ""}
            </p>
          )}
        </div>
        <div className="table-actions">
          <button className="btn btn--ghost btn--sm" onClick={loadMembers} disabled={loading}>
            {loading ? "Chargement" : "Actualiser"}
          </button>
          <button className="btn btn--secondary btn--sm" onClick={() => exportMembersCSV(members, books)} disabled={loading || !members.length}>
            Export Membres (CSV)
          </button>
          <button className="btn btn--secondary btn--sm" onClick={() => exportHistoryCSV(contract, books)} disabled={loading}>
            Export Historique (CSV)
          </button>
        </div>
      </div>

      {error && <p className="empty-state">{error}</p>}

      {loading ? (
        <p className="empty-state">Chargement du registre…</p>
      ) : members.length === 0 ? (
        <p className="empty-state">Aucun membre inscrit pour le moment.</p>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>N°</th>
                <th>Nom complet</th>
                <th>Portefeuille</th>
                <th>Statut</th>
                <th>Situation</th>
                <th>Ouvrage emprunté</th>
                <th style={{ textAlign: "right" }}>Actions admin</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m, i) => {
                const titre  = getBorrowedTitle(m);
                const isBusy = busyAddr === m.wallet;
                const isActive = !!m.isRegistered;
                return (
                  <tr key={m.wallet} style={!isActive ? { opacity: 0.55 } : {}}>
                    <td>{i + 1}</td>
                    <td className="cell-strong">{m.name}</td>
                    <td className="cell-mono"><span title={m.wallet}>{formatAddr(m.wallet)}</span></td>
                    <td>
                      <span className={`pill ${isActive ? "pill--ok" : "pill--alert"}`}>
                        {isActive ? "Actif" : "Désactivé"}
                      </span>
                    </td>
                    <td>
                      <span className={`pill ${m.hasBorrowedBook ? "pill--alert" : "pill--ok"}`}>
                        {m.hasBorrowedBook ? "En emprunt" : "Disponible"}
                      </span>
                    </td>
                    <td className={titre ? "cell-gold" : "text-muted"}>{titre ?? "—"}</td>
                    <td style={{ textAlign: "right" }}>
                      {setMemberActive && (
                        <button
                          className={`btn btn--sm ${isActive ? "btn--danger-outline" : "btn--primary"}`}
                          onClick={() => setConfirm({ member: m, action: isActive ? "deactivate" : "reactivate" })}
                          disabled={isBusy || (isActive && m.hasBorrowedBook)}
                          title={
                            isActive && m.hasBorrowedBook
                              ? "Impossible : ce membre a un emprunt en cours"
                              : (isActive ? "Désactiver ce compte" : "Réactiver ce compte")
                          }
                        >
                          {isBusy ? "…" : (isActive ? "Désactiver" : "Réactiver")}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
