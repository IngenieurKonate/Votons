// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @title IVerificateurVote : la forme du vérificateur de la preuve de vote
/// @notice Généré par snarkjs à partir de vote.circom (Michel), sous le nom VoteVerifier.
///         Les 46 nombres publics sont dans l'ordre du contrat d'interface, partie 5.1 :
///         racine, idElection, nbCases, nullifier, pk[2], puis les 10 cases (la case i à 6 + 4·i).
interface IVerificateurVote {
    function verifyProof(
        uint256[2] calldata a,
        uint256[2][2] calldata b,
        uint256[2] calldata c,
        uint256[46] calldata signauxPublics
    ) external view returns (bool);
}
