// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Etape, Parametres} from "./Types.sol";
import {IErreurs} from "./interfaces/IErreurs.sol";
import {IVerificateurVote} from "./interfaces/IVerificateurVote.sol";
import {IVerificateurDechiffrement} from "./interfaces/IVerificateurDechiffrement.sol";

/// @title Election : une élection Votons, de la création au résultat
/// @notice Créée uniquement par ElectionFactory. Cette version contient la création et les
///         lectures ; les actions de chaque étape arrivent aux étapes suivantes du travail.
contract Election is IErreurs {
    // ------------------------------------------------------------------ constantes

    uint256 public constant MAX_CASES = 10;
    uint256 public constant MIN_CANDIDATS = 2;
    uint256 public constant MAX_CANDIDATS = MAX_CASES - 1; // la dernière case est le vote blanc
    string public constant VOTE_BLANC = "Vote blanc";

    // ------------------------------------------------------------------ événements (partie 6.6)

    event EtapeChangee(Etape etape);
    event ClePubliee(address indexed scrutateur, uint256[2] pk);
    event ElecteurInscrit(uint256 indexed indice, uint256 feuille);
    event ListeValidee(address indexed responsable);
    event VoteAccepte(uint256 indexed nullifier, uint256[4][10] bulletin);
    event PartDeposee(address indexed scrutateur, uint256[2][10] parts);
    event ResultatPublie(uint256[] voix);

    // ------------------------------------------------------------------ informations fixes

    uint256 public immutable id;
    address public immutable admin;
    address public immutable agent;
    uint64 public immutable debutVote;
    uint64 public immutable finVote;
    uint256 public immutable nbCases;
    IVerificateurVote public immutable verificateurVote;
    IVerificateurDechiffrement public immutable verificateurDechiffrement;

    string public nom;
    string[] private _candidats;
    address[3] private _responsables;
    address[] private _scrutateurs;

    // ------------------------------------------------------------------ état

    Etape public etape;

    // ------------------------------------------------------------------ création

    /// @param id_ numéro donné par la Factory (le premier est 1)
    /// @param admin_ celui qui a appelé creerElection
    constructor(
        uint256 id_,
        address admin_,
        Parametres memory p,
        IVerificateurVote verificateurVote_,
        IVerificateurDechiffrement verificateurDechiffrement_
    ) {
        _verifierParametres(admin_, p);

        id = id_;
        admin = admin_;
        agent = p.agent;
        debutVote = p.debutVote;
        finVote = p.finVote;
        nbCases = p.candidats.length + 1;
        verificateurVote = verificateurVote_;
        verificateurDechiffrement = verificateurDechiffrement_;

        nom = p.nom;
        for (uint256 i = 0; i < p.candidats.length; i++) {
            _candidats.push(p.candidats[i]);
        }
        _candidats.push(VOTE_BLANC);
        _responsables = p.responsables;
        _scrutateurs = p.scrutateurs;
        // etape vaut Creation (0) sans rien écrire.
    }

    /// Refuse, avec ParametresInvalides, tout ce qui rendrait l'élection inutilisable ou truquable.
    function _verifierParametres(address admin_, Parametres memory p) private view {
        // Nom et candidats
        if (bytes(p.nom).length == 0) revert ParametresInvalides();
        uint256 n = p.candidats.length;
        if (n < MIN_CANDIDATS || n > MAX_CANDIDATS) revert ParametresInvalides();
        for (uint256 i = 0; i < n; i++) {
            bytes32 empreinte = keccak256(bytes(p.candidats[i]));
            if (bytes(p.candidats[i]).length == 0) revert ParametresInvalides();
            if (empreinte == keccak256(bytes(VOTE_BLANC))) revert ParametresInvalides();
            for (uint256 j = 0; j < i; j++) {
                if (empreinte == keccak256(bytes(p.candidats[j]))) revert ParametresInvalides();
            }
        }

        // Dates : la fin est dans le futur et après le début
        if (p.finVote <= block.timestamp || p.finVote <= p.debutVote) revert ParametresInvalides();

        // Scrutateurs : 1 (première version) ou 3 (version finale)
        uint256 s = p.scrutateurs.length;
        if (s != 1 && s != 3) revert ParametresInvalides();

        // Adresses : aucune nulle, toutes différentes (un compte = un seul rôle, l'admin compris)
        address[] memory comptes = new address[](5 + s);
        comptes[0] = admin_;
        comptes[1] = p.agent;
        for (uint256 i = 0; i < 3; i++) comptes[2 + i] = p.responsables[i];
        for (uint256 i = 0; i < s; i++) comptes[5 + i] = p.scrutateurs[i];
        for (uint256 i = 0; i < comptes.length; i++) {
            if (comptes[i] == address(0)) revert ParametresInvalides();
            for (uint256 j = 0; j < i; j++) {
                if (comptes[i] == comptes[j]) revert ParametresInvalides();
            }
        }
    }

    // ------------------------------------------------------------------ lectures (partie 6.5)

    /// Les noms des cases, avec « Vote blanc » en dernier.
    function candidats() external view returns (string[] memory) {
        return _candidats;
    }

    function responsables() external view returns (address[3] memory) {
        return _responsables;
    }

    function scrutateurs() external view returns (address[] memory) {
        return _scrutateurs;
    }
}
