import { useState, useEffect, useCallback } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useContract } from "./hooks/useContract";
import { useNotifications } from "./hooks/useNotifications";
import { useTheme } from "./hooks/useTheme";
import { getAllBooks, getMember } from "./services/api";
import Header               from "./components/Header";
import Dashboard            from "./components/Dashboard";
import LandingPage          from "./components/LandingPage";
import NotificationCenter   from "./components/NotificationCenter";
import UserLogin            from "./pages/UserLogin";
import UserForgotPassword   from "./pages/UserForgotPassword";
import UserDashboard        from "./pages/UserDashboard";
import UserHome             from "./pages/UserHome";

const GANACHE_CHAIN_ID = "1337";

function Web3App() {
  const {
    account, isOwner, connectWallet, disconnect, loading: walletLoading,
    reseau, contract, addBook, updateBookInfo, removeBook, setMemberActive,
    registerMember, borrowBook, returnBook,
    reserveBook, cancelReservation,
  } = useContract();
  const { notifications, dismiss, dismissByType, push } = useNotifications(contract);
  const { theme, toggleTheme } = useTheme();

  const [books,        setBooks]        = useState([]);
  const [member,       setMember]       = useState(null);
  const [memberCount,  setMemberCount]  = useState(0);
  const [loading,      setLoading]      = useState(false);
  const [showLanding,  setShowLanding]  = useState(true);

  const chargerDonnees = useCallback(async () => {
    if (!account) return;
    setLoading(true);
    try {
      const [livres, membreData] = await Promise.all([
        getAllBooks(),
        getMember(account),
      ]);
      setBooks(livres);
      setMember(membreData.isRegistered ? membreData : null);

      if (contract) {
        const count = await contract.memberCount();
        setMemberCount(Number(count));
      }
    } catch {
      setBooks([]);
      setMember(null);
    } finally {
      setLoading(false);
    }
  }, [account, contract]);

  const apresAction = useCallback(async (text, type) => {
    const notifType = type === "success" ? "success" : "error";
    push(text, notifType);
    if (type === "success") await chargerDonnees();
  }, [push, chargerDonnees]);

  useEffect(() => { chargerDonnees(); }, [chargerDonnees]);

  // Auto-refresh admin quand un utilisateur Web2 agit (events blockchain)
  useEffect(() => {
    if (!contract) return;
    const refresh = () => chargerDonnees();
    contract.on("BookBorrowed",     refresh);
    contract.on("BookReturned",     refresh);
    contract.on("MemberRegistered", refresh);
    contract.on("BookReserved",     refresh);
    return () => {
      contract.off("BookBorrowed",     refresh);
      contract.off("BookReturned",     refresh);
      contract.off("MemberRegistered", refresh);
      contract.off("BookReserved",     refresh);
    };
  }, [contract, chargerDonnees]);

  const hasEthereum   = typeof window !== "undefined" && typeof window.ethereum !== "undefined";
  const mauvaisReseau = account && reseau && reseau !== GANACHE_CHAIN_ID;

  useEffect(() => {
    if (mauvaisReseau) {
      push(
        `Réseau incorrect (chainId ${reseau}). Sélectionnez Ganache Local (1337) dans votre portefeuille.`,
        "warn",
        0
      );
    } else {
      dismissByType("warn");
    }
  }, [mauvaisReseau, reseau, push, dismissByType]);

  const handleEnter = useCallback(async () => {
    if (!account) {
      const connectedAccount = await connectWallet();
      if (!connectedAccount) return;
    }
    setShowLanding(false);
  }, [account, connectWallet]);

  const handleDisconnect = useCallback(() => {
    disconnect();
    setBooks([]);
    setMember(null);
    setMemberCount(0);
    setShowLanding(true);
  }, [disconnect]);

  if (showLanding) {
    return (
      <LandingPage
        account={account}
        connectWallet={handleEnter}
        walletLoading={walletLoading}
        hasEthereum={hasEthereum}
      />
    );
  }

  return (
    <div className="app-container">
      <Header
        account={account}
        isOwner={isOwner}
        onDisconnect={handleDisconnect}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      <NotificationCenter notifications={notifications} onDismiss={dismiss} />

      <main className="main-content">
        <Dashboard
          account={account}
          member={member}
          isOwner={isOwner}
          books={books}
          memberCount={memberCount}
          loading={loading}
          contract={contract}
          addBook={addBook}
          registerMember={registerMember}
          borrowBook={borrowBook}
          returnBook={returnBook}
          reserveBook={reserveBook}
          cancelReservation={cancelReservation}
          updateBookInfo={updateBookInfo}
          removeBook={removeBook}
          setMemberActive={setMemberActive}
          onSuccess={apresAction}
        />
      </main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/"                    element={<Web3App />} />
        <Route path="/users"               element={<UserLogin />} />
        <Route path="/users/home"          element={<UserHome />} />
        <Route path="/users/forgot"        element={<UserForgotPassword />} />
        <Route path="/users/dashboard"     element={<UserDashboard />} />
        <Route path="*"                    element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
