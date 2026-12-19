// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IVerificateurVote} from "../interfaces/IVerificateurVote.sol";

/// @title FauxVerificateurVote : remplace le VoteVerifier de Michel en attendant qu'il soit livré
/// @notice Répond oui (ou non, si on le lui demande) sans regarder la preuve.
///         Pour les tests et le développement local uniquement : jamais déployé sur Sepolia.
contract FauxVerificateurVote is IVerificateurVote {
    bool public reponse = true;

    function choisirReponse(bool nouvelleReponse) external {
        reponse = nouvelleReponse;
    }

    function verifyProof(
        uint256[2] calldata,
        uint256[2][2] calldata,
        uint256[2] calldata,
        uint256[46] calldata
    ) external view returns (bool) {
        return reponse;
    }
}
