// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/Ownable.sol";

/// @title LibrarySystem — Système de gestion de bibliothèque décentralisé
contract LibrarySystem is Ownable {

    // ─── Structures ───────────────────────────────────────────────────────────

    struct Book {
        uint256 id;
        string  title;
        string  author;
        string  isbn;
        bool    isAvailable;
        address borrowedBy;
        uint256 borrowedAt;
    }

    struct Member {
        address wallet;
        string  name;
        bool    isRegistered;
        uint256 borrowedBookId;
        bool    hasBorrowedBook;
    }

    struct BorrowHistory {
        address borrower;
        uint256 borrowedAt;
        uint256 returnedAt;
    }

    // ─── Variables d'état ─────────────────────────────────────────────────────

    uint256 public bookCount;
    uint256 public memberCount;

    mapping(uint256 => Book)             public books;
    mapping(address => Member)           public members;
    mapping(uint256 => BorrowHistory[])  public bookHistory;
    mapping(uint256 => address[])        private reservations;  // file d'attente par livre
    mapping(address => uint256)          private memberReservation; // 0 = aucune réservation

    // ─── Événements ───────────────────────────────────────────────────────────

    event BookAdded(uint256 indexed bookId, string title, string author);
    event BookBorrowed(uint256 indexed bookId, address indexed borrower);
    event BookReturned(uint256 indexed bookId, address indexed borrower);
    event MemberRegistered(address indexed wallet, string name);
    event BookReserved(uint256 indexed bookId, address indexed reserver);
    event ReservationCancelled(uint256 indexed bookId, address indexed reserver);
    event BookUpdated(uint256 indexed bookId, string title, string author);
    event BookRemoved(uint256 indexed bookId);
    event MemberDeactivated(address indexed wallet);
    event MemberReactivated(address indexed wallet);

    // ─── Modificateurs ────────────────────────────────────────────────────────

    modifier onlyRegistered() {
        require(members[msg.sender].isRegistered, "Vous devez etre membre");
        _;
    }

    modifier bookExists(uint256 _bookId) {
        require(_bookId > 0 && _bookId <= bookCount, "Ce livre n'existe pas");
        _;
    }

    // ─── Constructeur ─────────────────────────────────────────────────────────

    constructor() Ownable() {}

    // ─── Fonctions admin (onlyOwner) ──────────────────────────────────────────

    function addBook(string memory _title, string memory _author, string memory _isbn)
        external onlyOwner
    {
        require(bytes(_title).length > 0,  "Titre vide");
        require(bytes(_author).length > 0, "Auteur vide");
        require(bytes(_isbn).length > 0,   "ISBN vide");

        bookCount++;
        books[bookCount] = Book({
            id: bookCount, title: _title, author: _author, isbn: _isbn,
            isAvailable: true, borrowedBy: address(0), borrowedAt: 0
        });
        emit BookAdded(bookCount, _title, _author);
    }

    /// @notice Met à jour titre/auteur/ISBN d'un livre existant
    function updateBookInfo(
        uint256 _bookId,
        string memory _title,
        string memory _author,
        string memory _isbn
    ) external onlyOwner bookExists(_bookId) {
        require(bytes(_title).length > 0,  "Titre vide");
        require(bytes(_author).length > 0, "Auteur vide");
        require(bytes(_isbn).length > 0,   "ISBN vide");

        books[_bookId].title  = _title;
        books[_bookId].author = _author;
        books[_bookId].isbn   = _isbn;
        emit BookUpdated(_bookId, _title, _author);
    }

    /// @notice Retire un livre du catalogue (uniquement si disponible)
    function removeBook(uint256 _bookId) external onlyOwner bookExists(_bookId) {
        require(books[_bookId].isAvailable, "Livre emprunte, retour requis");

        // Marqueur de suppression : titre/auteur effaces + flag d'indisponibilite
        books[_bookId].title       = "[Retire]";
        books[_bookId].author      = "[Retire]";
        books[_bookId].isbn        = "";
        books[_bookId].isAvailable = false;
        books[_bookId].borrowedBy  = address(0xdEaD);  // marqueur "supprime"

        // Nettoyer la file de reservation
        delete reservations[_bookId];
        emit BookRemoved(_bookId);
    }

    /// @notice Desactive un membre (ne peut plus emprunter)
    function setMemberActive(address _wallet, bool _active) external onlyOwner {
        require(members[_wallet].isRegistered, "Pas membre");
        members[_wallet].isRegistered = _active;
        if (_active) emit MemberReactivated(_wallet);
        else         emit MemberDeactivated(_wallet);
    }

    // ─── Fonctions membres ────────────────────────────────────────────────────

    function registerMember(string memory _name) external {
        require(!members[msg.sender].isRegistered, "Deja membre");
        require(bytes(_name).length > 0, "Nom vide");
        members[msg.sender] = Member({
            wallet: msg.sender, name: _name, isRegistered: true,
            borrowedBookId: 0, hasBorrowedBook: false
        });
        memberCount++;
        emit MemberRegistered(msg.sender, _name);
    }

    function borrowBook(uint256 _bookId) external onlyRegistered bookExists(_bookId) {
        require(books[_bookId].isAvailable, "Livre non disponible");
        require(!members[msg.sender].hasBorrowedBook, "Vous avez deja un emprunt en cours");

        // Si des réservations existent, vérifier que l'emprunteur est le premier
        if (reservations[_bookId].length > 0) {
            require(reservations[_bookId][0] == msg.sender, "Un autre membre a reserve ce livre");
            _removeFirstReservation(_bookId);
            memberReservation[msg.sender] = 0;
        }

        books[_bookId].isAvailable = false;
        books[_bookId].borrowedBy  = msg.sender;
        books[_bookId].borrowedAt  = block.timestamp;
        members[msg.sender].borrowedBookId  = _bookId;
        members[msg.sender].hasBorrowedBook = true;

        bookHistory[_bookId].push(BorrowHistory({
            borrower: msg.sender, borrowedAt: block.timestamp, returnedAt: 0
        }));
        emit BookBorrowed(_bookId, msg.sender);
    }

    function returnBook(uint256 _bookId) external onlyRegistered bookExists(_bookId) {
        require(!books[_bookId].isAvailable, "Livre non emprunte");
        require(books[_bookId].borrowedBy == msg.sender, "Ce n'est pas votre emprunt");

        books[_bookId].isAvailable = true;
        books[_bookId].borrowedBy  = address(0);
        books[_bookId].borrowedAt  = 0;
        members[msg.sender].borrowedBookId  = 0;
        members[msg.sender].hasBorrowedBook = false;

        if (bookHistory[_bookId].length > 0) {
            bookHistory[_bookId][bookHistory[_bookId].length - 1].returnedAt = block.timestamp;
        }
        emit BookReturned(_bookId, msg.sender);
    }

    // ─── Réservations ─────────────────────────────────────────────────────────

    function reserveBook(uint256 _bookId) external onlyRegistered bookExists(_bookId) {
        require(!books[_bookId].isAvailable, "Le livre est disponible, empruntez-le directement");
        require(!members[msg.sender].hasBorrowedBook, "Vous avez deja un emprunt en cours");
        require(memberReservation[msg.sender] == 0, "Vous avez deja une reservation");

        // Vérifier que l'emprunteur actuel n'essaie pas de réserver son propre livre
        require(books[_bookId].borrowedBy != msg.sender, "Vous empruntez deja ce livre");

        // Vérifier qu'il n'est pas déjà dans la file
        address[] storage queue = reservations[_bookId];
        for (uint256 i = 0; i < queue.length; i++) {
            require(queue[i] != msg.sender, "Deja en file d'attente");
        }

        reservations[_bookId].push(msg.sender);
        memberReservation[msg.sender] = _bookId;
        emit BookReserved(_bookId, msg.sender);
    }

    function cancelReservation(uint256 _bookId) external bookExists(_bookId) {
        require(memberReservation[msg.sender] == _bookId, "Aucune reservation pour ce livre");

        address[] storage queue = reservations[_bookId];
        for (uint256 i = 0; i < queue.length; i++) {
            if (queue[i] == msg.sender) {
                queue[i] = queue[queue.length - 1];
                queue.pop();
                memberReservation[msg.sender] = 0;
                emit ReservationCancelled(_bookId, msg.sender);
                return;
            }
        }
    }

    // ─── Fonctions déléguées (Backend Web2 → Blockchain, onlyOwner) ───────────

    /// @notice L'owner inscrit un membre Web2 sur la blockchain
    function registerMemberFor(address _user, string memory _name) external onlyOwner {
        require(_user != address(0), "Adresse invalide");
        require(!members[_user].isRegistered, "Deja membre");
        require(bytes(_name).length > 0, "Nom vide");

        members[_user] = Member({
            wallet: _user, name: _name, isRegistered: true,
            borrowedBookId: 0, hasBorrowedBook: false
        });
        memberCount++;
        emit MemberRegistered(_user, _name);
    }

    /// @notice L'owner emprunte au nom d'un utilisateur Web2
    function borrowBookFor(address _user, uint256 _bookId)
        external onlyOwner bookExists(_bookId)
    {
        require(members[_user].isRegistered, "Utilisateur non membre");
        require(books[_bookId].isAvailable, "Livre non disponible");
        require(!members[_user].hasBorrowedBook, "Emprunt en cours");

        if (reservations[_bookId].length > 0) {
            require(reservations[_bookId][0] == _user, "Un autre membre a reserve");
            _removeFirstReservation(_bookId);
            memberReservation[_user] = 0;
        }

        books[_bookId].isAvailable = false;
        books[_bookId].borrowedBy  = _user;
        books[_bookId].borrowedAt  = block.timestamp;
        members[_user].borrowedBookId  = _bookId;
        members[_user].hasBorrowedBook = true;

        bookHistory[_bookId].push(BorrowHistory({
            borrower: _user, borrowedAt: block.timestamp, returnedAt: 0
        }));
        emit BookBorrowed(_bookId, _user);
    }

    /// @notice L'owner retourne au nom d'un utilisateur Web2
    function returnBookFor(address _user, uint256 _bookId)
        external onlyOwner bookExists(_bookId)
    {
        require(!books[_bookId].isAvailable, "Livre non emprunte");
        require(books[_bookId].borrowedBy == _user, "Ce n'est pas son emprunt");

        books[_bookId].isAvailable = true;
        books[_bookId].borrowedBy  = address(0);
        books[_bookId].borrowedAt  = 0;
        members[_user].borrowedBookId  = 0;
        members[_user].hasBorrowedBook = false;

        if (bookHistory[_bookId].length > 0) {
            bookHistory[_bookId][bookHistory[_bookId].length - 1].returnedAt = block.timestamp;
        }
        emit BookReturned(_bookId, _user);
    }

    /// @notice L'owner réserve au nom d'un utilisateur Web2
    function reserveBookFor(address _user, uint256 _bookId)
        external onlyOwner bookExists(_bookId)
    {
        require(members[_user].isRegistered, "Utilisateur non membre");
        require(!books[_bookId].isAvailable, "Livre disponible, empruntez directement");
        require(!members[_user].hasBorrowedBook, "Emprunt en cours");
        require(memberReservation[_user] == 0, "Reservation deja existante");
        require(books[_bookId].borrowedBy != _user, "Vous empruntez deja ce livre");

        address[] storage queue = reservations[_bookId];
        for (uint256 i = 0; i < queue.length; i++) {
            require(queue[i] != _user, "Deja en file d'attente");
        }
        reservations[_bookId].push(_user);
        memberReservation[_user] = _bookId;
        emit BookReserved(_bookId, _user);
    }

    /// @notice L'owner annule une réservation au nom d'un utilisateur Web2
    function cancelReservationFor(address _user, uint256 _bookId)
        external onlyOwner bookExists(_bookId)
    {
        require(memberReservation[_user] == _bookId, "Aucune reservation");
        address[] storage queue = reservations[_bookId];
        for (uint256 i = 0; i < queue.length; i++) {
            if (queue[i] == _user) {
                queue[i] = queue[queue.length - 1];
                queue.pop();
                memberReservation[_user] = 0;
                emit ReservationCancelled(_bookId, _user);
                return;
            }
        }
    }

    // ─── Fonctions de lecture (view) ──────────────────────────────────────────

    function getBook(uint256 _bookId) external view bookExists(_bookId) returns (Book memory) {
        return books[_bookId];
    }

    function getMember(address _wallet) external view returns (Member memory) {
        return members[_wallet];
    }

    function getAllBooks() external view returns (Book[] memory) {
        Book[] memory all = new Book[](bookCount);
        for (uint256 i = 1; i <= bookCount; i++) all[i - 1] = books[i];
        return all;
    }

    function getAvailableBooks() external view returns (uint256[] memory) {
        uint256 count = 0;
        for (uint256 i = 1; i <= bookCount; i++) if (books[i].isAvailable) count++;
        uint256[] memory available = new uint256[](count);
        uint256 idx = 0;
        for (uint256 i = 1; i <= bookCount; i++) if (books[i].isAvailable) available[idx++] = i;
        return available;
    }

    function getBookHistory(uint256 _bookId) external view bookExists(_bookId) returns (BorrowHistory[] memory) {
        return bookHistory[_bookId];
    }

    function getReservations(uint256 _bookId) external view bookExists(_bookId) returns (address[] memory) {
        return reservations[_bookId];
    }

    function getMemberReservation(address _wallet) external view returns (uint256) {
        return memberReservation[_wallet];
    }

    // ─── Interne ──────────────────────────────────────────────────────────────

    function _removeFirstReservation(uint256 _bookId) internal {
        address[] storage queue = reservations[_bookId];
        for (uint256 i = 0; i < queue.length - 1; i++) {
            queue[i] = queue[i + 1];
        }
        queue.pop();
    }
}
