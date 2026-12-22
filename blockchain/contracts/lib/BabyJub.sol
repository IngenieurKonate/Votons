// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @title BabyJub : calculs sur la courbe Baby Jubjub, la même que circomlib
/// @notice Sert à additionner les votes chiffrés, à combiner les clés des scrutateurs
///         et à vérifier le résultat (contrat d'interface, parties 2 et 4).
/// @dev Courbe : A·x² + y² = 1 + D·x²·y², tous les calculs se font modulo Q.
///      Un point est une paire (x, y). Le point neutre, le « zéro » de l'addition, est (0, 1).
library BabyJub {
    /// Le corps : tous les calculs se font modulo ce nombre (appelé p dans le contrat d'interface).
    uint256 internal constant Q =
        21888242871839275222246405745257275088548364400416034343698204186575808495617;

    /// Les deux coefficients de l'équation de la courbe.
    uint256 internal constant A = 168700;
    uint256 internal constant D = 168696;

    /// Le point G (BASE8 dans circomlib), celui qui sert à chiffrer et à fabriquer les clés.
    uint256 internal constant GX =
        5299619240641551281634865583518297030282874472190772894086521144482721001553;
    uint256 internal constant GY =
        16950150798460657717958625567821834550301663161624707787222815936182638968203;

    /// Un calcul a demandé une division par zéro : un des points n'est pas sur la courbe.
    /// N'arrive jamais avec des points validés par une preuve.
    error PointInvalide();

    /// @notice Additionne deux points de la courbe.
    /// @dev Formule d'addition des courbes d'Edwards tordues :
    ///      x3 = (x1·y2 + y1·x2) / (1 + D·x1·x2·y1·y2)
    ///      y3 = (y1·y2 - A·x1·x2) / (1 - D·x1·x2·y1·y2)
    function ajouter(uint256 x1, uint256 y1, uint256 x2, uint256 y2)
        internal
        view
        returns (uint256 x3, uint256 y3)
    {
        uint256 x1x2 = mulmod(x1, x2, Q);
        uint256 y1y2 = mulmod(y1, y2, Q);
        uint256 dxy = mulmod(D, mulmod(x1x2, y1y2, Q), Q);

        uint256 numerateurX = addmod(mulmod(x1, y2, Q), mulmod(y1, x2, Q), Q);
        uint256 numerateurY = addmod(y1y2, Q - mulmod(A, x1x2, Q), Q);

        x3 = mulmod(numerateurX, inverser(addmod(1, dxy, Q)), Q);
        y3 = mulmod(numerateurY, inverser(addmod(1, Q - dxy, Q)), Q);
    }

    /// @notice L'opposé d'un point : P + opposer(P) = (0, 1).
    function opposer(uint256 x, uint256 y) internal pure returns (uint256, uint256) {
        return ((Q - x) % Q, y);
    }

    /// @notice Soustrait le second point du premier.
    function soustraire(uint256 x1, uint256 y1, uint256 x2, uint256 y2)
        internal
        view
        returns (uint256, uint256)
    {
        (uint256 ox, uint256 oy) = opposer(x2, y2);
        return ajouter(x1, y1, ox, oy);
    }

    /// @notice Calcule k·P, c'est-à-dire P additionné k fois à lui-même.
    /// @dev Méthode « doubler et ajouter » : environ 2 additions par bit de k.
    ///      Prévue pour de petits k, comme un nombre de voix (au plus 8 192, soit 14 bits).
    function multiplier(uint256 k, uint256 x, uint256 y)
        internal
        view
        returns (uint256 rx, uint256 ry)
    {
        (rx, ry) = (0, 1);
        while (k != 0) {
            if (k & 1 == 1) {
                (rx, ry) = ajouter(rx, ry, x, y);
            }
            k >>= 1;
            if (k != 0) {
                (x, y) = ajouter(x, y, x, y);
            }
        }
    }

    /// @notice Vrai si (x, y) vérifie l'équation de la courbe.
    function surCourbe(uint256 x, uint256 y) internal pure returns (bool) {
        if (x >= Q || y >= Q) return false;
        uint256 x2 = mulmod(x, x, Q);
        uint256 y2 = mulmod(y, y, Q);
        uint256 gauche = addmod(mulmod(A, x2, Q), y2, Q);
        uint256 droite = addmod(1, mulmod(D, mulmod(x2, y2, Q), Q), Q);
        return gauche == droite;
    }

    /// @notice L'inverse de a modulo Q : le nombre b tel que a·b = 1 (modulo Q).
    /// @dev Petit théorème de Fermat : b = a^(Q-2) modulo Q, calculé par le contrat
    ///      précompilé d'Ethereum à l'adresse 0x05 (exponentiation modulaire), peu coûteux.
    function inverser(uint256 a) internal view returns (uint256 b) {
        if (a == 0) revert PointInvalide();
        uint256 exposant = Q - 2;
        uint256 modulo = Q;
        bool ok;
        assembly {
            let m := mload(0x40)
            mstore(m, 0x20) // taille de a, en octets
            mstore(add(m, 0x20), 0x20) // taille de l'exposant
            mstore(add(m, 0x40), 0x20) // taille du modulo
            mstore(add(m, 0x60), a)
            mstore(add(m, 0x80), exposant)
            mstore(add(m, 0xa0), modulo)
            ok := staticcall(gas(), 0x05, m, 0xc0, m, 0x20)
            b := mload(m)
        }
        if (!ok) revert PointInvalide();
    }
}
