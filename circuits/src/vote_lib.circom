pragma circom 2.2.3;

include "circomlib/circuits/poseidon.circom";
include "circomlib/circuits/bitify.circom";
include "circomlib/circuits/babyjub.circom";
include "circomlib/circuits/escalarmulany.circom";
include "circomlib/circuits/escalarmulfix.circom";
include "circomlib/circuits/comparators.circom";

// Votons : les briques du circuit de vote (contrat d'interface, partie 5.1).
// Le circuit vérifie :
//  1. la feuille Poseidon(Poseidon(cnie), Poseidon(secret)) mène à la racine publique ;
//  2. nullifier = Poseidon(secret, idElection) ;
//  3. chaque choix vaut 0 ou 1, et leur somme vaut 1 ;
//  4. les cases à partir de nbCases valent 0 ;
//  5. les 10 cases sont chiffrées avec pk : A = alea·G et B = choix·G + alea·pk ;
//  6. chaque direction vaut 0 ou 1.
// G est le point BASE8 de Baby Jubjub.

// Un niveau de l'arbre : direction = 1 si le nœud courant est à DROITE de son voisin.
template NiveauArbre() {
    signal input noeud;
    signal input voisin;
    signal input direction;
    signal output parent;

    direction * (direction - 1) === 0; // règle 6

    // Si direction = 1, on échange le nœud et son voisin, sans « if » (interdit dans un circuit)
    signal ecart;
    ecart <== direction * (voisin - noeud);
    component h = Poseidon(2);
    h.inputs[0] <== noeud + ecart;
    h.inputs[1] <== voisin - ecart;
    parent <== h.out;
}

template CheminArbre(profondeur) {
    signal input feuille;
    signal input voisins[profondeur];
    signal input directions[profondeur];
    signal output racine;

    component niveau[profondeur];
    signal noeud[profondeur + 1];
    noeud[0] <== feuille;
    for (var i = 0; i < profondeur; i++) {
        niveau[i] = NiveauArbre();
        niveau[i].noeud <== noeud[i];
        niveau[i].voisin <== voisins[i];
        niveau[i].direction <== directions[i];
        noeud[i + 1] <== niveau[i].parent;
    }
    racine <== noeud[profondeur];
}

// Chiffre une case : A = alea·G et B = v·G + alea·pk, pour v égal à 0 ou 1
template ChiffrerCase() {
    signal input v;
    signal input alea;
    signal input pk[2];
    signal output A[2];
    signal output B[2];

    var BASE8[2] = [
        5299619240641551281634865583518297030282874472190772894086521144482721001553,
        16950150798460657717958625567821834550301663161624707787222815936182638968203
    ];

    component bits = Num2Bits(251);
    bits.in <== alea;

    component aleaG = EscalarMulFix(251, BASE8);
    for (var i = 0; i < 251; i++) aleaG.e[i] <== bits.out[i];
    A[0] <== aleaG.out[0];
    A[1] <== aleaG.out[1];

    component aleaPk = EscalarMulAny(251);
    for (var i = 0; i < 251; i++) aleaPk.e[i] <== bits.out[i];
    aleaPk.p[0] <== pk[0];
    aleaPk.p[1] <== pk[1];

    // v·G vaut (0, 1) si v = 0, et G si v = 1. Juste seulement parce que v vaut 0 ou 1 (règle 3)
    signal vG[2];
    vG[0] <== v * BASE8[0];
    vG[1] <== 1 + v * (BASE8[1] - 1);

    component somme = BabyAdd();
    somme.x1 <== vG[0];
    somme.y1 <== vG[1];
    somme.x2 <== aleaPk.out[0];
    somme.y2 <== aleaPk.out[1];
    B[0] <== somme.xout;
    B[1] <== somme.yout;
}

template Vote(profondeur, maxCases) {
    // Données publiques : l'ordre de déclaration fixe leur ordre pour le contrat
    signal input racine;
    signal input idElection;
    signal input nbCases;
    signal input nullifier;
    signal input pk[2];
    signal input bulletin[maxCases][4]; // [Ax, Ay, Bx, By] pour chaque case

    // Données privées : elles ne quittent jamais le navigateur
    signal input secret;
    signal input cnie;
    signal input voisins[profondeur];
    signal input directions[profondeur];
    signal input choix[maxCases];
    signal input alea[maxCases];

    // 1. L'électeur est dans l'arbre
    component hCnie = Poseidon(1);
    hCnie.inputs[0] <== cnie;
    component hSecret = Poseidon(1);
    hSecret.inputs[0] <== secret;
    component feuille = Poseidon(2);
    feuille.inputs[0] <== hCnie.out;
    feuille.inputs[1] <== hSecret.out;

    component chemin = CheminArbre(profondeur);
    chemin.feuille <== feuille.out;
    for (var i = 0; i < profondeur; i++) {
        chemin.voisins[i] <== voisins[i];
        chemin.directions[i] <== directions[i];
    }
    chemin.racine === racine;

    // 2. Le nullifier est le bon pour cette élection
    component n = Poseidon(2);
    n.inputs[0] <== secret;
    n.inputs[1] <== idElection;
    n.out === nullifier;

    // 3 et 4. Une seule case remplie, parmi les cases utilisées (1 ≤ nbCases ≤ maxCases)
    component pasTrop = LessEqThan(8);
    pasTrop.in[0] <== nbCases;
    pasTrop.in[1] <== maxCases;
    pasTrop.out === 1;
    component auMoinsUne = GreaterEqThan(8);
    auMoinsUne.in[0] <== nbCases;
    auMoinsUne.in[1] <== 1;
    auMoinsUne.out === 1;

    signal total[maxCases + 1];
    total[0] <== 0;
    component utilisee[maxCases];
    signal horsBulletin[maxCases];
    for (var i = 0; i < maxCases; i++) {
        choix[i] * (choix[i] - 1) === 0;
        total[i + 1] <== total[i] + choix[i];

        utilisee[i] = LessThan(8);
        utilisee[i].in[0] <== i;
        utilisee[i].in[1] <== nbCases;
        horsBulletin[i] <== choix[i] * (1 - utilisee[i].out);
        horsBulletin[i] === 0;
    }
    total[maxCases] === 1;

    // 5. Les 10 cases sont bien chiffrées, même celles qui ne servent pas
    component chiffre[maxCases];
    for (var i = 0; i < maxCases; i++) {
        chiffre[i] = ChiffrerCase();
        chiffre[i].v <== choix[i];
        chiffre[i].alea <== alea[i];
        chiffre[i].pk[0] <== pk[0];
        chiffre[i].pk[1] <== pk[1];
        chiffre[i].A[0] === bulletin[i][0];
        chiffre[i].A[1] === bulletin[i][1];
        chiffre[i].B[0] === bulletin[i][2];
        chiffre[i].B[1] === bulletin[i][3];
    }
}
