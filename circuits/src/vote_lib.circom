pragma circom 2.2.3;

include "circomlib/circuits/poseidon.circom";
include "circomlib/circuits/bitify.circom";
include "circomlib/circuits/babyjub.circom";
include "circomlib/circuits/escalarmulany.circom";
include "circomlib/circuits/escalarmulfix.circom";
include "circomlib/circuits/comparators.circom";

// Votons : gabarits du circuit de vote (sans main)
//  1. leaf = Poseidon(Poseidon(cnie), Poseidon(s)) appartient a l'arbre de racine root
//  2. nullifier = Poseidon(s, electionId)
//  3. exactement UNE case vaut 1, les autres 0, aucune case >= nbSlots n'est remplie
//  4. chaque case i est chiffree : C1_i = r_i*G ; C2_i = v_i*G + r_i*PK
// G = Base8 de Baby Jubjub.

// Un niveau de l'arbre de Merkle : pathIndex = 1 si le noeud courant est a DROITE.
template MerkleLevel() {
    signal input cur;
    signal input sibling;
    signal input pathIndex;
    signal output out;

    pathIndex * (pathIndex - 1) === 0;

    signal t;
    t <== pathIndex * (sibling - cur);
    component h = Poseidon(2);
    h.inputs[0] <== cur + t;
    h.inputs[1] <== sibling - t;
    out <== h.out;
}

template MerkleProof(depth) {
    signal input leaf;
    signal input pathElements[depth];
    signal input pathIndices[depth];
    signal output root;

    component lv[depth];
    signal cur[depth + 1];
    cur[0] <== leaf;
    for (var i = 0; i < depth; i++) {
        lv[i] = MerkleLevel();
        lv[i].cur <== cur[i];
        lv[i].sibling <== pathElements[i];
        lv[i].pathIndex <== pathIndices[i];
        cur[i + 1] <== lv[i].out;
    }
    root <== cur[depth];
}

// Chiffrement ElGamal dans l'exposant d'un bit v : (r*G, v*G + r*PK)
template EncryptBit() {
    signal input v;
    signal input r;
    signal input pk[2];
    signal output c1[2];
    signal output c2[2];

    var BASE8[2] = [
        5299619240641551281634865583518297030282874472190772894086521144482721001553,
        16950150798460657717958625567821834550301663161624707787222815936182638968203
    ];

    component rBits = Num2Bits(251);
    rBits.in <== r;

    component rG = EscalarMulFix(251, BASE8);
    for (var i = 0; i < 251; i++) rG.e[i] <== rBits.out[i];
    c1[0] <== rG.out[0];
    c1[1] <== rG.out[1];

    component rPK = EscalarMulAny(251);
    for (var i = 0; i < 251; i++) rPK.e[i] <== rBits.out[i];
    rPK.p[0] <== pk[0];
    rPK.p[1] <== pk[1];

    signal vG[2];
    vG[0] <== v * BASE8[0];
    vG[1] <== 1 + v * (BASE8[1] - 1);

    component add = BabyAdd();
    add.x1 <== vG[0];
    add.y1 <== vG[1];
    add.x2 <== rPK.out[0];
    add.y2 <== rPK.out[1];
    c2[0] <== add.xout;
    c2[1] <== add.yout;
}

template Vote(depth, nSlots) {
    // entrees publiques (l'ORDRE est un contrat avec Karamo)
    signal input root;
    signal input nullifier;
    signal input electionId;
    signal input nbSlots;
    signal input pk[2];
    signal input c1x[nSlots];
    signal input c1y[nSlots];
    signal input c2x[nSlots];
    signal input c2y[nSlots];

    // entrees privees
    signal input cnie;
    signal input s;
    signal input pathElements[depth];
    signal input pathIndices[depth];
    signal input v[nSlots];
    signal input r[nSlots];

    // 1. appartenance a l'arbre
    component hCnie = Poseidon(1);
    hCnie.inputs[0] <== cnie;
    component hSecret = Poseidon(1);
    hSecret.inputs[0] <== s;
    component leaf = Poseidon(2);
    leaf.inputs[0] <== hCnie.out;
    leaf.inputs[1] <== hSecret.out;

    component mp = MerkleProof(depth);
    mp.leaf <== leaf.out;
    for (var i = 0; i < depth; i++) {
        mp.pathElements[i] <== pathElements[i];
        mp.pathIndices[i] <== pathIndices[i];
    }
    mp.root === root;

    // 2. nullifier
    component nf = Poseidon(2);
    nf.inputs[0] <== s;
    nf.inputs[1] <== electionId;
    nf.out === nullifier;

    // 3. une seule case remplie, parmi les cases utilisees
    component nbOk = LessEqThan(8);
    nbOk.in[0] <== nbSlots;
    nbOk.in[1] <== nSlots;
    nbOk.out === 1;
    component nbPos = GreaterEqThan(8);
    nbPos.in[0] <== nbSlots;
    nbPos.in[1] <== 1;
    nbPos.out === 1;

    signal sum[nSlots + 1];
    sum[0] <== 0;
    component used[nSlots];
    signal masked[nSlots];
    for (var i = 0; i < nSlots; i++) {
        v[i] * (v[i] - 1) === 0;
        sum[i + 1] <== sum[i] + v[i];

        used[i] = LessThan(8);
        used[i].in[0] <== i;
        used[i].in[1] <== nbSlots;
        masked[i] <== v[i] * (1 - used[i].out);
        masked[i] === 0;
    }
    sum[nSlots] === 1;

    // 4. chiffrement de chaque case
    component enc[nSlots];
    for (var i = 0; i < nSlots; i++) {
        enc[i] = EncryptBit();
        enc[i].v <== v[i];
        enc[i].r <== r[i];
        enc[i].pk[0] <== pk[0];
        enc[i].pk[1] <== pk[1];
        enc[i].c1[0] === c1x[i];
        enc[i].c1[1] === c1y[i];
        enc[i].c2[0] === c2x[i];
        enc[i].c2[1] === c2y[i];
    }
}