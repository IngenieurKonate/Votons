pragma circom 2.2.3;

include "vote_lib.circom";

// Circuit de production : arbre de 13 niveaux (8192 electeurs), bulletin de 10 cases.
component main {public [root, nullifier, electionId, nbSlots, pk, c1x, c1y, c2x, c2y]} = Vote(13, 10);