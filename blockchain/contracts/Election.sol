// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Etape, Preuve, Parametres} from "./Types.sol";
import {IErreurs} from "./interfaces/IErreurs.sol";
import {IVerificateurVote} from "./interfaces/IVerificateurVote.sol";
import {IVerificateurDechiffrement} from "./interfaces/IVerificateurDechiffrement.sol";
import {BabyJub} from "./lib/BabyJub.sol";
import {ArbreMerkle} from "./lib/ArbreMerkle.sol";

/// @title Election : une élection Votons, de la création au résultat
/// @notice Créée uniquement par ElectionFactory. Elle suit les 6 étapes de la partie 6.1 :
///         Creation, Inscriptions, Validation, Vote, Depouillement, Resultat.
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

    // Vote (étape Vote)
    mapping(uint256 => bool) public nullifierUtilise;
    uint256 public nombreVotes;
    // Totaux chiffrés des 10 cases : [Ax, Ay, Bx, By]. Une case jamais touchée contient (0, 0),
    // la valeur par défaut de Solidity : on la lit comme le point neutre (0, 1). (0, 0) n'est pas sur
    // la courbe, donc aucune vraie somme ne peut valoir (0, 0). Cela évite d'écrire 20 fois « 1 »
    // à l'ouverture du vote, soit environ 400 000 gaz.
    uint256[4][10] private _totaux;

    // Dépouillement (étape Depouillement)
    mapping(address => bool) public aDeposePart;
    uint256 private _nombreParts;
    // Somme des parts déposées, case par case : D_1 + D_2 + D_3. Même règle que les totaux :
    // (0, 0) se lit (0, 1). Chaque part reste lisible dans l'événement PartDeposee.
    uint256[2][10] private _sommeParts;
    uint256[] private _resultat;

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
        _exigerAgent();
        _inscrire(feuille);
    }

    /// Inscrit plusieurs électeurs avec une seule transaction, dans l'ordre donné et avec les mêmes
    /// règles que `inscrire`. C'est tout ou rien : un seul refus annule toute la liste.
    /// @dev Une transaction a une limite de gaz : le site envoie au plus 20 électeurs à la fois.
    function inscrirePlusieurs(uint256[] calldata nouvelles) external {
        _exigerAgent();
        if (nouvelles.length == 0) revert ParametresInvalides();
        for (uint256 i = 0; i < nouvelles.length; i++) _inscrire(nouvelles[i]);
    }

    function _exigerAgent() private view {
        if (msg.sender != agent) revert NonAutorise();
        _exigerEtape(Etape.Inscriptions);
    }

    function _inscrire(uint256 feuille) private {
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

    // ------------------------------------------------------------------ étape Vote

    /// Ajoute un vote chiffré aux totaux, si la preuve est valide. N'importe qui peut l'envoyer :
    /// en pratique c'est le relayeur, pour que l'adresse de l'électeur n'apparaisse jamais.
    /// @param nullifier Poseidon(secret, idElection) : le même électeur donne toujours le même
    /// @param bulletin les 10 cases chiffrées [Ax, Ay, Bx, By], y compris les cases non utilisées
    function voter(Preuve calldata preuve, uint256 nullifier, uint256[4][10] calldata bulletin) external {
        _exigerEtape(Etape.Vote);
        if (block.timestamp < debutVote || block.timestamp >= finVote) revert VoteFerme();
        // nullifier + p donnerait la même preuve mais un nouveau nullifier : on refuse tout nombre ≥ p
        if (nullifier >= BabyJub.Q) revert PreuveInvalide();
        if (nullifierUtilise[nullifier]) revert DoubleVote();

        // Les 46 données publiques, dans l'ordre de la partie 5.1. Racine, numéro, nombre de cases
        // et PK viennent de la mémoire du contrat, jamais de celui qui envoie le vote.
        uint256[46] memory signaux;
        signaux[0] = _arbre.racine();
        signaux[1] = id;
        signaux[2] = nbCases;
        signaux[3] = nullifier;
        signaux[4] = _clePublique[0];
        signaux[5] = _clePublique[1];
        for (uint256 i = 0; i < MAX_CASES; i++) {
            for (uint256 j = 0; j < 4; j++) {
                if (bulletin[i][j] >= BabyJub.Q) revert PreuveInvalide();
                signaux[6 + 4 * i + j] = bulletin[i][j];
            }
        }
        if (!verificateurVote.verifyProof(preuve.a, preuve.b, preuve.c, signaux)) revert PreuveInvalide();

        nullifierUtilise[nullifier] = true;
        nombreVotes++;

        // Addition homomorphe : total A += A du bulletin, total B += B du bulletin, case par case.
        // Seules les cases utilisées sont additionnées ; les autres restent à (0, 1).
        for (uint256 i = 0; i < nbCases; i++) {
            uint256[4] storage total = _totaux[i];
            (uint256 ax, uint256 ay) = _lirePoint(total[0], total[1]);
            (uint256 bx, uint256 by) = _lirePoint(total[2], total[3]);
            (total[0], total[1]) = BabyJub.ajouter(ax, ay, bulletin[i][0], bulletin[i][1]);
            (total[2], total[3]) = BabyJub.ajouter(bx, by, bulletin[i][2], bulletin[i][3]);
        }

        emit VoteAccepte(nullifier, bulletin);
    }

    /// Arrête le vote. L'admin peut fermer quand il veut ; après finVote, n'importe qui peut fermer,
    /// pour que le résultat ne dépende pas de l'admin. Un vote fermé ne se rouvre jamais.
    function fermerVote() external {
        _exigerEtape(Etape.Vote);
        if (msg.sender != admin && block.timestamp < finVote) revert VoteEncoreOuvert();
        _passerA(Etape.Depouillement);
    }

    // ------------------------------------------------------------------ étape Depouillement

    /// Un scrutateur dépose ses 10 parts D[i] = sk·A[i], avec la preuve qu'elles sont justes.
    /// @dev Même circuit que pour la clé (decrypt.circom). Le contrat prend lui-même la clé du
    ///      scrutateur et les totaux A : le scrutateur ne fournit que ses parts et la preuve.
    function deposerPart(uint256[2][10] calldata parts, Preuve calldata preuve) external {
        if (!_estScrutateur(msg.sender)) revert NonAutorise();
        _exigerEtape(Etape.Depouillement);
        if (aDeposePart[msg.sender]) revert DejaFait();

        uint256[42] memory signaux;
        signaux[0] = _cles[msg.sender][0];
        signaux[1] = _cles[msg.sender][1];
        for (uint256 i = 0; i < MAX_CASES; i++) {
            (signaux[2 + 2 * i], signaux[3 + 2 * i]) = _lirePoint(_totaux[i][0], _totaux[i][1]); // A[i]
            if (parts[i][0] >= BabyJub.Q || parts[i][1] >= BabyJub.Q) revert PreuveInvalide();
            signaux[22 + 2 * i] = parts[i][0]; // D[i]
            signaux[23 + 2 * i] = parts[i][1];
        }
        if (!verificateurDechiffrement.verifyProof(preuve.a, preuve.b, preuve.c, signaux)) {
            revert PreuveInvalide();
        }

        aDeposePart[msg.sender] = true;
        _nombreParts++;
        for (uint256 i = 0; i < nbCases; i++) {
            (uint256 x, uint256 y) = _lirePoint(_sommeParts[i][0], _sommeParts[i][1]);
            (_sommeParts[i][0], _sommeParts[i][1]) = BabyJub.ajouter(x, y, parts[i][0], parts[i][1]);
        }
        emit PartDeposee(msg.sender, parts);
    }

    /// Publie le nombre de voix de chaque case. N'importe qui peut le faire, car le contrat vérifie
    /// tout : voix[i]·G doit être égal au total déchiffré de la case i, et la somme des voix doit
    /// être égale au nombre de votes. Le calcul de t (recherche parmi 0 à 8 192) se fait hors chaîne.
    function publierResultat(uint256[] calldata voix) external {
        _exigerEtape(Etape.Depouillement);
        if (_nombreParts != _scrutateurs.length) revert PartsManquantes();
        if (voix.length != nbCases) revert ResultatFaux();

        uint256 somme = 0;
        for (uint256 i = 0; i < nbCases; i++) {
            if (voix[i] > nombreVotes) revert ResultatFaux(); // évite aussi tout dépassement dans la somme
            somme += voix[i];
            (uint256 totalX, uint256 totalY) = _totalDechiffre(i);
            (uint256 voixX, uint256 voixY) = BabyJub.multiplier(voix[i], BabyJub.GX, BabyJub.GY);
            if (totalX != voixX || totalY != voixY) revert ResultatFaux();
        }
        if (somme != nombreVotes) revert ResultatFaux();

        _resultat = voix;
        _passerA(Etape.Resultat);
        emit ResultatPublie(voix);
    }

    // ------------------------------------------------------------------ outils internes

    /// t·G de la case i : somme des B - (D_1 + D_2 + D_3).
    function _totalDechiffre(uint256 i) private view returns (uint256, uint256) {
        (uint256 bx, uint256 by) = _lirePoint(_totaux[i][2], _totaux[i][3]);
        (uint256 dx, uint256 dy) = _lirePoint(_sommeParts[i][0], _sommeParts[i][1]);
        return BabyJub.soustraire(bx, by, dx, dy);
    }

    /// Une case jamais touchée (0, 0) vaut le point neutre (0, 1).
    function _lirePoint(uint256 x, uint256 y) private pure returns (uint256, uint256) {
        return (x == 0 && y == 0) ? (0, 1) : (x, y);
    }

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

    /// Les 10 totaux chiffrés [Ax, Ay, Bx, By]. Une case sans vote vaut (0, 1) pour A et pour B.
    function totauxChiffres() external view returns (uint256[4][10] memory totaux) {
        for (uint256 i = 0; i < MAX_CASES; i++) {
            (totaux[i][0], totaux[i][1]) = _lirePoint(_totaux[i][0], _totaux[i][1]);
            (totaux[i][2], totaux[i][3]) = _lirePoint(_totaux[i][2], _totaux[i][3]);
        }
    }

    /// Les points t·G des 10 cases, quand toutes les parts sont déposées. C'est à partir d'eux que
    /// l'on cherche t, le nombre de voix, avant d'appeler publierResultat.
    function totauxDechiffres() external view returns (uint256[2][10] memory totaux) {
        if (_nombreParts != _scrutateurs.length) revert PartsManquantes();
        for (uint256 i = 0; i < MAX_CASES; i++) {
            (totaux[i][0], totaux[i][1]) = _totalDechiffre(i);
        }
    }

    /// Les voix par case, vide tant que le résultat n'est pas publié.
    function resultat() external view returns (uint256[] memory) {
        return _resultat;
    }
}
