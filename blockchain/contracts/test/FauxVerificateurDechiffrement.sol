// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IVerificateurDechiffrement} from "../interfaces/IVerificateurDechiffrement.sol";

/// @title FauxVerificateurDechiffrement : remplace le DecryptVerifier de Michel en attendant
/// @notice Répond oui (ou non, si on le lui demande) sans regarder la preuve.
///         Pour les tests et le développement local uniquement : jamais déployé sur Sepolia.
contract FauxVerificateurDechiffrement is IVerificateurDechiffrement {
    bool public reponse = true;

    function choisirReponse(bool nouvelleReponse) external {
        reponse = nouvelleReponse;
    }

    function verifyProof(
        uint256[2] calldata,
        uint256[2][2] calldata,
        uint256[2] calldata,
        uint256[42] calldata
    ) external view returns (bool) {
        return reponse;
    }
}
