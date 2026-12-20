// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// Les types communs à Election et ElectionFactory (contrat d'interface, partie 6.2).

/// Les 6 étapes d'une élection, dans l'ordre. On ne revient jamais en arrière.
enum Etape {
    Creation,
    Inscriptions,
    Validation,
    Vote,
    Depouillement,
    Resultat
}

/// Une preuve Groth16, telle que groth16.exportSolidityCallData de snarkjs la donne.
struct Preuve {
    uint256[2] a;
    uint256[2][2] b;
    uint256[2] c;
}

/// Ce que l'admin remplit pour créer une élection.
struct Parametres {
    string nom;
    string[] candidats; // 2 à 9, sans le vote blanc : le contrat l'ajoute
    address agent;
    address[3] responsables;
    address[] scrutateurs; // 1 ou 3
    uint64 debutVote;
    uint64 finVote;
}
