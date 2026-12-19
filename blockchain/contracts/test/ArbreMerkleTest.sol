// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {PoseidonT3} from "poseidon-solidity/PoseidonT3.sol";
import {ArbreMerkle} from "../lib/ArbreMerkle.sol";

/// @title ArbreMerkleTest : expose l'arbre de Merkle et Poseidon aux tests. Jamais déployé sur Sepolia.
contract ArbreMerkleTest {
    using ArbreMerkle for ArbreMerkle.Arbre;

    ArbreMerkle.Arbre private arbre;

    function ajouter(uint256 feuille) external returns (uint256) {
        return arbre.ajouter(feuille);
    }

    function racine() external view returns (uint256) {
        return arbre.racine();
    }

    function feuilles() external view returns (uint256[] memory) {
        return arbre.feuilles;
    }

    function zero(uint256 niveau) external pure returns (uint256) {
        return ArbreMerkle.zero(niveau);
    }

    function poseidon(uint256 gauche, uint256 droite) external pure returns (uint256) {
        return PoseidonT3.hash([gauche, droite]);
    }
}
