// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {PoseidonT3} from "poseidon-solidity/PoseidonT3.sol";

/// @title ArbreMerkle : la liste des inscrits résumée en une seule empreinte, la racine
/// @notice Arbre de 13 niveaux, soit 8 192 places (contrat d'interface, parties 2 et 4) :
///         première feuille à l'indice 0, places vides à 0, chaque nœud = Poseidon(gauche, droite).
/// @dev Arbre « incrémental » : on n'ajoute qu'à droite de la dernière feuille. Pour recalculer la
///      racine, il suffit de garder, à chaque niveau, le dernier nœud placé à gauche : 13 calculs de
///      Poseidon par ajout, au lieu de recalculer tout l'arbre.
library ArbreMerkle {
    uint256 internal constant PROFONDEUR = 13;
    uint256 internal constant CAPACITE = 8192;

    /// Les 8 192 places sont prises. Election vérifie avant et lève ListePleine (partie 6.7).
    error ArbrePlein();

    struct Arbre {
        uint256[] feuilles; // toutes les feuilles, dans l'ordre d'arrivée
        uint256[13] dernierGauche; // à chaque niveau, le dernier nœud placé à gauche
        uint256 derniereRacine; // racine après le dernier ajout
    }

    /// @notice Ajoute une feuille à droite de la dernière, et recalcule la racine.
    /// @return indice La place de la feuille, à partir de 0.
    function ajouter(Arbre storage arbre, uint256 feuille) internal returns (uint256 indice) {
        indice = arbre.feuilles.length;
        if (indice >= CAPACITE) revert ArbrePlein();
        arbre.feuilles.push(feuille);

        uint256 courant = feuille;
        uint256 position = indice;
        for (uint256 niveau = 0; niveau < PROFONDEUR; niveau++) {
            if (position & 1 == 0) {
                // Le nœud est à gauche : à sa droite, rien n'a encore été inscrit.
                arbre.dernierGauche[niveau] = courant;
                courant = PoseidonT3.hash([courant, zero(niveau)]);
            } else {
                // Le nœud est à droite : à sa gauche, le dernier nœud gauche de ce niveau.
                courant = PoseidonT3.hash([arbre.dernierGauche[niveau], courant]);
            }
            position >>= 1;
        }
        arbre.derniereRacine = courant;
    }

    /// @notice La racine actuelle. Celle d'un arbre vide est zero(13).
    function racine(Arbre storage arbre) internal view returns (uint256) {
        return arbre.feuilles.length == 0 ? zero(PROFONDEUR) : arbre.derniereRacine;
    }

    /// @notice L'empreinte d'un sous-arbre entièrement vide du niveau donné.
    /// @dev zero(0) = 0 et zero(n + 1) = Poseidon(zero(n), zero(n)). Valeurs calculées avec
    ///      circomlibjs, et revérifiées par blockchain/test/arbre.test.js.
    function zero(uint256 niveau) internal pure returns (uint256) {
        uint256[14] memory zeros = [
            uint256(0),
            14744269619966411208579211824598458697587494354926760081771325075741142829156,
            7423237065226347324353380772367382631490014989348495481811164164159255474657,
            11286972368698509976183087595462810875513684078608517520839298933882497716792,
            3607627140608796879659380071776844901612302623152076817094415224584923813162,
            19712377064642672829441595136074946683621277828620209496774504837737984048981,
            20775607673010627194014556968476266066927294572720319469184847051418138353016,
            3396914609616007258851405644437304192397291162432396347162513310381425243293,
            21551820661461729022865262380882070649935529853313286572328683688269863701601,
            6573136701248752079028194407151022595060682063033565181951145966236778420039,
            12413880268183407374852357075976609371175688755676981206018884971008854919922,
            14271763308400718165336499097156975241954733520325982997864342600795471836726,
            20066985985293572387227381049700832219069292839614107140851619262827735677018,
            9394776414966240069580838672673694685292165040808226440647796406499139370960
        ];
        return zeros[niveau];
    }
}
