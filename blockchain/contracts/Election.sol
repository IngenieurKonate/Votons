// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Etape, Preuve, Parametres} from "./Types.sol";
import {IErreurs} from "./interfaces/IErreurs.sol";
import {IVerificateurVote} from "./interfaces/IVerificateurVote.sol";
import {IVerificateurDechiffrement} from "./interfaces/IVerificateurDechiffrement.sol";
import {BabyJub} from "./lib/BabyJub.sol";
import {ArbreMerkle} from "./lib/ArbreMerkle.sol";

/// @title Election : une élection Votons, de la création au résultat
/// @notice Créée uniquement par ElectionFactory. Cette version va jusqu'à la validation de la
///         liste ; le vote et le dépouillement arrivent aux étapes suivantes du travail.
contract Election is IErreurs {
    using ArbreMerkle for ArbreMerkle.Arbre;

    // ------------------------------------------------------------------ constantes

    uint256 public constant MAX_CASES = 10;
    uint256 public constant MIN_CANDIDATS = 2;
    uint256 public constant MAX_CANDIDATS = MAX_CASES - 1; // la dernière case est le vote blanc
    uint256 public constant SEUIL_RESPONSABLES = 2; // validations nécessaires, sur 3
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

    // L'arbre est déclaré en premier : la longueur de ses feuilles est dans la case mémoire 0.
    // Le test de ListePleine s'en sert pour simuler 8 192 inscrits sans les inscrire un par un.
    ArbreMerkle.Arbre private _arbre;

    string public nom;
    string[] private _candidats;
    address[3] private _responsables;
    address[] private _scrutateurs;

    // ------------------------------------------------------------------ état

    Etape public etape;

    // Clés des scrutateurs (étape Creation)
    mapping(address => uint256[2]) private _cles; // [0, 0] tant que la clé n'est pas publiée
    uint256 private _nombreCles;
    uint256[2] private _clePublique; // PK = somme des clés, calculée à l'ouverture des inscriptions

    // Inscriptions (étape Inscriptions)
    mapping(uint256 => bool) private _inscrit;

    // Validation de la liste (étape Validation)
    uint256 public nombreValidations;
    mapping(address => bool) public aValide;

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

    // ------------------------------------------------------------------ étape Creation

    /// Un scrutateur publie sa clé publique pk = sk·G, avec la preuve qu'il connaît sk.
    /// @dev La preuve est celle de decrypt.circom avec A[i] = G et D[i] = pk dans les 10 cases
    ///      (partie 5.2). Sans elle, le dernier scrutateur pourrait choisir sa clé en fonction
    ///      des autres et déchiffrer seul tous les votes.
    function publierCle(uint256[2] calldata pk, Preuve calldata preuve) external {
        if (!_estScrutateur(msg.sender)) revert NonAutorise();
        _exigerEtape(Etape.Creation);
        if (_cles[msg.sender][0] != 0 || _cles[msg.sender][1] != 0) revert DejaFait();
        if (pk[0] >= BabyJub.Q || pk[1] >= BabyJub.Q) revert PreuveInvalide();
        if (pk[0] == 0 && pk[1] == 1) revert ParametresInvalides(); // clé nulle : sk = 0
        if (!BabyJub.surCourbe(pk[0], pk[1])) revert ParametresInvalides();

        uint256[42] memory signaux;
        signaux[0] = pk[0];
        signaux[1] = pk[1];
        for (uint256 i = 0; i < MAX_CASES; i++) {
            signaux[2 + 2 * i] = BabyJub.GX; // A[i] = G
            signaux[3 + 2 * i] = BabyJub.GY;
            signaux[22 + 2 * i] = pk[0]; // D[i] = pk
            signaux[23 + 2 * i] = pk[1];
        }
        if (!verificateurDechiffrement.verifyProof(preuve.a, preuve.b, preuve.c, signaux)) {
            revert PreuveInvalide();
        }

        _cles[msg.sender] = pk;
        _nombreCles++;
        emit ClePubliee(msg.sender, pk);
    }

    /// L'admin ouvre les inscriptions, quand tous les scrutateurs ont publié leur clé.
    /// Le contrat calcule alors la clé de l'élection : PK = PK_1 + PK_2 + PK_3.
    function ouvrirInscriptions() external {
        if (msg.sender != admin) revert NonAutorise();
        _exigerEtape(Etape.Creation);
        if (_nombreCles != _scrutateurs.length) revert ClesManquantes();

        (uint256 x, uint256 y) = (0, 1); // le point neutre
        for (uint256 i = 0; i < _scrutateurs.length; i++) {
            uint256[2] storage cle = _cles[_scrutateurs[i]];
            (x, y) = BabyJub.ajouter(x, y, cle[0], cle[1]);
        }
        // Des clés qui s'annulent donneraient PK = (0, 1) : les votes ne seraient pas chiffrés.
        if (x == 0 && y == 1) revert ParametresInvalides();
        _clePublique = [x, y];

        _passerA(Etape.Inscriptions);
    }

    // ------------------------------------------------------------------ étape Inscriptions

    /// L'agent inscrit un électeur : feuille = Poseidon(Poseidon(cnie), Poseidon(secret)).
    function inscrire(uint256 feuille) external {
        if (msg.sender != agent) revert NonAutorise();
        _exigerEtape(Etape.Inscriptions);
        if (feuille == 0 || feuille >= BabyJub.Q) revert ParametresInvalides(); // 0 = place vide
        if (_inscrit[feuille]) revert DejaInscrit();
        if (_arbre.feuilles.length >= ArbreMerkle.CAPACITE) revert ListePleine();

        _inscrit[feuille] = true;
        uint256 indice = _arbre.ajouter(feuille);
        emit ElecteurInscrit(indice, feuille);
    }

    /// L'admin fige la liste. Les responsables peuvent alors la vérifier.
    function fermerInscriptions() external {
        if (msg.sender != admin) revert NonAutorise();
        _exigerEtape(Etape.Inscriptions);
        _passerA(Etape.Validation);
    }

    // ------------------------------------------------------------------ étape Validation

    /// Un responsable valide la liste. À la 2e validation, le vote s'ouvre automatiquement.
    function validerListe() external {
        if (!_estResponsable(msg.sender)) revert NonAutorise();
        _exigerEtape(Etape.Validation);
        if (aValide[msg.sender]) revert DejaFait();

        aValide[msg.sender] = true;
        nombreValidations++;
        emit ListeValidee(msg.sender);

        if (nombreValidations == SEUIL_RESPONSABLES) _passerA(Etape.Vote);
    }

    // ------------------------------------------------------------------ outils internes

    function _exigerEtape(Etape attendue) private view {
        if (etape != attendue) revert MauvaiseEtape();
    }

    function _passerA(Etape suivante) private {
        etape = suivante;
        emit EtapeChangee(suivante);
    }

    function _estScrutateur(address compte) private view returns (bool) {
        for (uint256 i = 0; i < _scrutateurs.length; i++) {
            if (_scrutateurs[i] == compte) return true;
        }
        return false;
    }

    function _estResponsable(address compte) private view returns (bool) {
        for (uint256 i = 0; i < 3; i++) {
            if (_responsables[i] == compte) return true;
        }
        return false;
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

    /// Racine de l'arbre des inscrits : c'est elle que la preuve de vote utilise.
    function racine() external view returns (uint256) {
        return _arbre.racine();
    }

    function nombreInscrits() external view returns (uint256) {
        return _arbre.feuilles.length;
    }

    /// Toutes les feuilles, dans l'ordre : l'électeur en a besoin pour calculer son chemin.
    function feuilles() external view returns (uint256[] memory) {
        return _arbre.feuilles;
    }

    /// PK de l'élection, [0, 0] avant l'ouverture des inscriptions.
    function clePublique() external view returns (uint256[2] memory) {
        return _clePublique;
    }

    /// Clé d'un scrutateur, [0, 0] si elle n'est pas publiée.
    function clePubliqueDe(address scrutateur) external view returns (uint256[2] memory) {
        return _cles[scrutateur];
    }
}
