// Hook MetaMask + Ethers.js — connexion wallet et instance du contrat
import { useState, useEffect, useCallback } from "react";
import { ethers } from "ethers";

const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS;
const GANACHE_CHAIN_ID = 1337;

// ABI minimal pour les interactions directes depuis le frontend
const ABI = [
  "function owner() view returns (address)",
  "function bookCount() view returns (uint256)",
  "function memberCount() view returns (uint256)",
  "function getAllBooks() view returns (tuple(uint256 id, string title, string author, string isbn, bool isAvailable, address borrowedBy, uint256 borrowedAt)[])",
  "function getBook(uint256) view returns (tuple(uint256 id, string title, string author, string isbn, bool isAvailable, address borrowedBy, uint256 borrowedAt))",
  "function getMember(address) view returns (tuple(address wallet, string name, bool isRegistered, uint256 borrowedBookId, bool hasBorrowedBook))",
  "function getBookHistory(uint256) view returns (tuple(address borrower, uint256 borrowedAt, uint256 returnedAt)[])",
  "function getReservations(uint256) view returns (address[])",
  "function getMemberReservation(address) view returns (uint256)",
  "function addBook(string, string, string)",
  "function updateBookInfo(uint256, string, string, string)",
  "function removeBook(uint256)",
  "function setMemberActive(address, bool)",
  "function registerMember(string)",
  "function borrowBook(uint256)",
  "function returnBook(uint256)",
  "function reserveBook(uint256)",
  "function cancelReservation(uint256)",
  "event BookAdded(uint256 indexed, string, string)",
  "event BookBorrowed(uint256 indexed, address indexed)",
  "event BookReturned(uint256 indexed, address indexed)",
  "event MemberRegistered(address indexed, string)",
  "event BookReserved(uint256 indexed, address indexed)",
  "event ReservationCancelled(uint256 indexed, address indexed)",
  "event BookUpdated(uint256 indexed, string, string)",
  "event BookRemoved(uint256 indexed)",
  "event MemberDeactivated(address indexed)",
  "event MemberReactivated(address indexed)",
];

export function useContract() {
  const [account, setAccount] = useState(null);
  const [contract, setContract] = useState(null);
  const [isOwner, setIsOwner] = useState(false);
  const [loading, setLoading] = useState(false);
  const [reseau, setReseau] = useState(null);

  const initialiserContrat = useCallback(async (compteAdresse) => {
    const provider = new ethers.BrowserProvider(window.ethereum);
    const reseau = await provider.getNetwork();
    setReseau(reseau.chainId.toString());

    const signer = await provider.getSigner();
    const instanceContrat = new ethers.Contract(CONTRACT_ADDRESS, ABI, signer);
    setContract(instanceContrat);

    const ownerAdresse = await instanceContrat.owner();
    setIsOwner(ownerAdresse.toLowerCase() === compteAdresse.toLowerCase());
  }, []);

  useEffect(() => {
    if (!window.ethereum) return;

    const verifierConnexion = async () => {
      const comptes = await window.ethereum.request({ method: "eth_accounts" });
      if (comptes.length > 0) {
        setAccount(comptes[0]);
        await initialiserContrat(comptes[0]);
      }
    };

    verifierConnexion();

    window.ethereum.on("accountsChanged", async (comptes) => {
      if (comptes.length > 0) {
        setAccount(comptes[0]);
        await initialiserContrat(comptes[0]);
      } else {
        setAccount(null);
        setContract(null);
        setIsOwner(false);
      }
    });

    window.ethereum.on("chainChanged", () => window.location.reload());
  }, [initialiserContrat]);

  const connectWallet = useCallback(async () => {
    if (!window.ethereum) {
      alert("MetaMask n'est pas installé. Veuillez l'installer pour utiliser cette application.");
      return null;
    }

    setLoading(true);
    try {
      const comptes = await window.ethereum.request({ method: "eth_requestAccounts" });
      setAccount(comptes[0]);
      await initialiserContrat(comptes[0]);
      return comptes[0];
    } catch (err) {
      console.error("Erreur de connexion MetaMask :", err);
      return null;
    } finally {
      setLoading(false);
    }
  }, [initialiserContrat]);

  const addBook = useCallback(async (title, author, isbn) => {
    if (!contract) throw new Error("Contrat non initialisé");
    const tx = await contract.addBook(title, author, isbn);
    return tx.wait();
  }, [contract]);

  const registerMember = useCallback(async (name) => {
    if (!contract) throw new Error("Contrat non initialisé");
    const tx = await contract.registerMember(name);
    return tx.wait();
  }, [contract]);

  const borrowBook = useCallback(async (bookId) => {
    if (!contract) throw new Error("Contrat non initialisé");
    const tx = await contract.borrowBook(bookId);
    return tx.wait();
  }, [contract]);

  const returnBook = useCallback(async (bookId) => {
    if (!contract) throw new Error("Contrat non initialisé");
    const tx = await contract.returnBook(bookId);
    return tx.wait();
  }, [contract]);

  const updateBookInfo = useCallback(async (bookId, title, author, isbn) => {
    if (!contract) throw new Error("Contrat non initialisé");
    const tx = await contract.updateBookInfo(bookId, title, author, isbn);
    return tx.wait();
  }, [contract]);

  const removeBook = useCallback(async (bookId) => {
    if (!contract) throw new Error("Contrat non initialisé");
    const tx = await contract.removeBook(bookId);
    return tx.wait();
  }, [contract]);

  const setMemberActive = useCallback(async (wallet, active) => {
    if (!contract) throw new Error("Contrat non initialisé");
    const tx = await contract.setMemberActive(wallet, active);
    return tx.wait();
  }, [contract]);

  const reserveBook = useCallback(async (bookId) => {
    if (!contract) throw new Error("Contrat non initialisé");
    const tx = await contract.reserveBook(bookId);
    return tx.wait();
  }, [contract]);

  const cancelReservation = useCallback(async (bookId) => {
    if (!contract) throw new Error("Contrat non initialisé");
    const tx = await contract.cancelReservation(bookId);
    return tx.wait();
  }, [contract]);

  const disconnect = useCallback(() => {
    setAccount(null);
    setContract(null);
    setIsOwner(false);
    setReseau(null);
  }, []);

  return {
    account,
    contract,
    isOwner,
    connectWallet,
    disconnect,
    loading,
    reseau,
    addBook,
    updateBookInfo,
    removeBook,
    setMemberActive,
    registerMember,
    borrowBook,
    returnBook,
    reserveBook,
    cancelReservation,
  };
}
