pragma circom 2.2.3;

include "vote_lib.circom";

// Circuit de vote : arbre de 13 niveaux (8 192 électeurs), bulletin de 10 cases.
// Les 46 données publiques, dans l'ordre du contrat d'interface (partie 5.1) :
// racine, idElection, nbCases, nullifier, pk[2], puis bulletin[10][4] (la case i à la position 6 + 4·i).
component main {public [racine, idElection, nbCases, nullifier, pk, bulletin]} = Vote(13, 10);
