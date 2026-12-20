// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Parametres} from "./Types.sol";
import {Election} from "./Election.sol";
import {IErreurs} from "./interfaces/IErreurs.sol";
import {IVerificateurVote} from "./interfaces/IVerificateurVote.sol";
import {IVerificateurDechiffrement} from "./interfaces/IVerificateurDechiffrement.sol";

/// @title ElectionFactory : le point d'entrée unique de Votons
/// @notice Crée les élections et garde leur liste. Le site n'a besoin que de son adresse
///         (shared/contracts/adresses.json) pour retrouver toutes les élections.
contract ElectionFactory is IErreurs {
    event ElectionCreee(uint256 indexed id, address adresse, address indexed admin, string nom);

    /// Les deux vérificateurs de Michel, donnés une fois au déploiement et passés à chaque élection.
    IVerificateurVote public immutable verificateurVote;
    IVerificateurDechiffrement public immutable verificateurDechiffrement;

    address[] private _elections;
    mapping(address => bool) public estElection;

    constructor(IVerificateurVote verificateurVote_, IVerificateurDechiffrement verificateurDechiffrement_) {
        if (address(verificateurVote_) == address(0) || address(verificateurDechiffrement_) == address(0)) {
            revert ParametresInvalides();
        }
        verificateurVote = verificateurVote_;
        verificateurDechiffrement = verificateurDechiffrement_;
    }

    /// Crée une élection. Celui qui appelle en devient l'admin.
    function creerElection(Parametres calldata p) external returns (address) {
        uint256 id = _elections.length + 1;
        Election election = new Election(id, msg.sender, p, verificateurVote, verificateurDechiffrement);

        _elections.push(address(election));
        estElection[address(election)] = true;
        emit ElectionCreee(id, address(election), msg.sender, p.nom);
        return address(election);
    }

    function nombreElections() external view returns (uint256) {
        return _elections.length;
    }

    /// Adresse de l'élection numéro `id`. Le premier id est 1 ; un id inconnu est refusé.
    function elections(uint256 id) external view returns (address) {
        if (id == 0 || id > _elections.length) revert ParametresInvalides();
        return _elections[id - 1];
    }
}
