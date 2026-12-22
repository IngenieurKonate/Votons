// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @title IVerificateurDechiffrement : la forme du vérificateur de la preuve de déchiffrement
/// @notice Généré par snarkjs à partir de decrypt.circom (Michel), sous le nom DecryptVerifier.
///         Les 42 nombres publics sont dans l'ordre du contrat d'interface, partie 5.2 :
///         pk[2] du scrutateur, A[10][2] (positions 2 à 21), D[10][2] (positions 22 à 41).
interface IVerificateurDechiffrement {
    function verifyProof(
        uint256[2] calldata a,
        uint256[2][2] calldata b,
        uint256[2] calldata c,
        uint256[42] calldata signauxPublics
    ) external view returns (bool);
}
