// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IVerificateurVote} from "../interfaces/IVerificateurVote.sol";

/// @title FauxVerificateurVote : remplace le VoteVerifier de Michel en attendant qu'il soit livré
/// @notice Répond oui (ou non, si on le lui demande) sans regarder la preuve.
///         Avec exigerSignaux, il ne répond oui que si le contrat lui envoie exactement les
///         46 nombres attendus (ordre du contrat d'interface, partie 5.1).
///         Pour les tests et le développement local uniquement : jamais déployé sur Sepolia.
contract FauxVerificateurVote is IVerificateurVote {
    bool public reponse = true;
    bytes32 public empreinteAttendue; // 0 : n'importe quels nombres

    function choisirReponse(bool nouvelleReponse) external {
        reponse = nouvelleReponse;
    }

    function exigerSignaux(uint256[46] calldata signaux) external {
        empreinteAttendue = keccak256(abi.encode(signaux));
    }

    function verifyProof(
        uint256[2] calldata,
        uint256[2][2] calldata,
        uint256[2] calldata,
        uint256[46] calldata signaux
    ) external view returns (bool) {
        if (empreinteAttendue != 0 && keccak256(abi.encode(signaux)) != empreinteAttendue) return false;
        return reponse;
    }
}
