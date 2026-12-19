pragma circom 2.2.3;

include "circomlib/circuits/bitify.circom";
include "circomlib/circuits/comparators.circom";
include "circomlib/circuits/escalarmulany.circom";
include "circomlib/circuits/escalarmulfix.circom";

// Votons : circuit de dechiffrement, UNE preuve pour les 10 cases.
//
// Entrees publiques (42 nombres, dans cet ordre, cf. contrat_interface.md 5.2) :
//   positions 0-1   : pk[2]      cle publique du scrutateur
//   positions 2-21  : A[10][2]   premiere moitie des 10 totaux chiffres
//   positions 22-41 : D[10][2]   les 10 parts de dechiffrement
// Entree privee : sk, le morceau de cle du scrutateur.
//
// Le circuit prouve :  pk = sk * G   et   D[i] = sk * A[i]  pour les 10 cases.
// Cas particulier : si A[i] est le point neutre (0, 1) (case inutilisee, ou aucun vote),
// alors D[i] doit valoir (0, 1). Le multiplicateur de circomlib ne sait pas traiter (0, 1) :
// on le remplace par G dans le calcul, puis on force le resultat a (0, 1).

// Une case : D = sk * A, avec A = (0, 1) accepte.
template DecryptCase() {
    signal input A[2];
    signal input bits[251];   // bits de sk
    signal output D[2];

    var GX = 5299619240641551281634865583518297030282874472190772894086521144482721001553;
    var GY = 16950150798460657717958625567821834550301663161624707787222815936182638968203;

    // estNeutre = 1 si A.x = 0
    component z = IsZero();
    z.in <== A[0];
    signal estNeutre;
    estNeutre <== z.out;

    // si x = 0, alors y doit valoir 1 (refuse le point d'ordre 2 (0, -1))
    estNeutre * (A[1] - 1) === 0;

    // point utilise pour le calcul : G si A est neutre, sinon A
    signal t0;
    signal t1;
    t0 <== estNeutre * (GX - A[0]);
    t1 <== estNeutre * (GY - A[1]);

    component m = EscalarMulAny(251);
    for (var i = 0; i < 251; i++) m.e[i] <== bits[i];
    m.p[0] <== A[0] + t0;
    m.p[1] <== A[1] + t1;

    // resultat : sk*A, ou (0, 1) si A est neutre
    signal u0;
    signal u1;
    u0 <== m.out[0] * (1 - estNeutre);
    u1 <== m.out[1] * (1 - estNeutre);
    D[0] <== u0;
    D[1] <== u1 + estNeutre;
}

template Decrypt(nCases) {
    // entrees publiques : l'ORDRE de declaration fixe l'ordre des signaux publics
    signal input pk[2];
    signal input A[nCases][2];
    signal input D[nCases][2];
    // entree privee
    signal input sk;

    var BASE8[2] = [
        5299619240641551281634865583518297030282874472190772894086521144482721001553,
        16950150798460657717958625567821834550301663161624707787222815936182638968203
    ];

    component bits = Num2Bits(251);
    bits.in <== sk;

    // pk = sk * G
    component pkc = EscalarMulFix(251, BASE8);
    for (var i = 0; i < 251; i++) pkc.e[i] <== bits.out[i];
    pkc.out[0] === pk[0];
    pkc.out[1] === pk[1];

    // D[i] = sk * A[i]
    component c[nCases];
    for (var k = 0; k < nCases; k++) {
        c[k] = DecryptCase();
        c[k].A[0] <== A[k][0];
        c[k].A[1] <== A[k][1];
        for (var i = 0; i < 251; i++) c[k].bits[i] <== bits.out[i];
        c[k].D[0] === D[k][0];
        c[k].D[1] === D[k][1];
    }
}

component main {public [pk, A, D]} = Decrypt(10);