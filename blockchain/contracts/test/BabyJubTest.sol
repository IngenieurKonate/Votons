// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {BabyJub} from "../lib/BabyJub.sol";

/// @title BabyJubTest : expose la bibliothèque BabyJub aux tests. Jamais déployé sur Sepolia.
contract BabyJubTest {
    function constantes() external pure returns (uint256 q, uint256 gx, uint256 gy) {
        return (BabyJub.Q, BabyJub.GX, BabyJub.GY);
    }

    function ajouter(uint256 x1, uint256 y1, uint256 x2, uint256 y2)
        external
        view
        returns (uint256, uint256)
    {
        return BabyJub.ajouter(x1, y1, x2, y2);
    }

    function opposer(uint256 x, uint256 y) external pure returns (uint256, uint256) {
        return BabyJub.opposer(x, y);
    }

    function soustraire(uint256 x1, uint256 y1, uint256 x2, uint256 y2)
        external
        view
        returns (uint256, uint256)
    {
        return BabyJub.soustraire(x1, y1, x2, y2);
    }

    function multiplier(uint256 k, uint256 x, uint256 y) external view returns (uint256, uint256) {
        return BabyJub.multiplier(k, x, y);
    }

    function surCourbe(uint256 x, uint256 y) external pure returns (bool) {
        return BabyJub.surCourbe(x, y);
    }

    /// Gas consommé par une seule addition (sans le coût fixe d'une transaction).
    function gasAjout(uint256 x1, uint256 y1, uint256 x2, uint256 y2)
        external
        view
        returns (uint256 gasUtilise, uint256 x3, uint256 y3)
    {
        uint256 avant = gasleft();
        (x3, y3) = BabyJub.ajouter(x1, y1, x2, y2);
        gasUtilise = avant - gasleft();
    }

    /// Gas consommé par une multiplication k·P.
    function gasMultiplication(uint256 k, uint256 x, uint256 y)
        external
        view
        returns (uint256 gasUtilise, uint256 rx, uint256 ry)
    {
        uint256 avant = gasleft();
        (rx, ry) = BabyJub.multiplier(k, x, y);
        gasUtilise = avant - gasleft();
    }
}
