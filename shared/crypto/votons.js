// Bibliotheque de reference Votons (cote JS) : miroir exact des circuits.
const crypto = require("crypto");
const { buildPoseidon, buildBabyjub } = require("circomlibjs");

// Parametres de production : 13 niveaux (8192 electeurs), 10 cases.
// init({ depth: 4, slots: 2 }) donne une variante reduite pour des tests rapides.
async function init({ depth = 13, slots = 10 } = {}) {
  const DEPTH = depth;
  const N_SLOTS = slots;
  const MAX_VOTERS = 1 << DEPTH;

  const poseidon = await buildPoseidon("bn128");
  const babyjub = await buildBabyjub("bn128");
  const F = babyjub.F;
  const toBig = (x) => BigInt(F.toObject(x));
  const H = (...xs) => toBig(poseidon(xs.map((x) => BigInt(x))));
  const L = babyjub.subOrder; // ordre du sous-groupe (premier)
  const G = [toBig(babyjub.Base8[0]), toBig(babyjub.Base8[1])];
  const O = [0n, 1n]; // element neutre
  const toPt = (p) => [F.e(p[0]), F.e(p[1])];
  const fromPt = (p) => [toBig(p[0]), toBig(p[1])];
  const add = (a, b) => fromPt(babyjub.addPoint(toPt(a), toPt(b)));
  const mul = (p, k) => fromPt(babyjub.mulPointEscalar(toPt(p), BigInt(k)));
  const neg = (p) => [(babyjub.F.p - p[0]) % babyjub.F.p, p[1]];
  const sub = (a, b) => add(a, neg(b));
  const eq = (a, b) => a[0] === b[0] && a[1] === b[1];

  // ---------- encodages ----------
  // CNIE -> entier : octets ASCII (majuscules, sans espaces) en big-endian.
  const cnieToField = (s) => {
    const norm = String(s).trim().toUpperCase();
    if (!/^[A-Z0-9]{3,16}$/.test(norm)) throw new Error("CNIE invalide: " + s);
    return BigInt("0x" + Buffer.from(norm, "ascii").toString("hex"));
  };
  const randScalar = () => {
    // uniforme dans [1, L-1] par rejet
    for (;;) {
      const x = BigInt("0x" + crypto.randomBytes(32).toString("hex")) & ((1n << 251n) - 1n);
      if (x > 0n && x < L) return x;
    }
  };

  // ---------- arbre de Merkle (Poseidon) ----------
  // Feuille vide = 0 ; zeros[i+1] = H(zeros[i], zeros[i]).
  const zeros = [0n];
  for (let i = 0; i < DEPTH; i++) zeros.push(H(zeros[i], zeros[i]));

  class MerkleTree {
    constructor(depth = DEPTH) {
      this.depth = depth;
      this.leaves = [];
    }
    insert(leaf) {
      if (this.leaves.length >= 1 << this.depth) throw new Error("arbre plein");
      this.leaves.push(BigInt(leaf));
      return this.leaves.length - 1;
    }
    // Place une feuille a un index precis (pour tester les bords de l'arbre).
    setLeaf(index, leaf) {
      while (this.leaves.length <= index) this.leaves.push(0n);
      this.leaves[index] = BigInt(leaf);
    }
    _levels() {
      let level = this.leaves.slice();
      const levels = [level];
      for (let d = 0; d < this.depth; d++) {
        const next = [];
        for (let i = 0; i < level.length; i += 2) {
          const l = level[i];
          const r = i + 1 < level.length ? level[i + 1] : zeros[d];
          next.push(H(l, r));
        }
        level = next;
        levels.push(level);
      }
      return levels;
    }
    root() {
      if (this.leaves.length === 0) return zeros[this.depth];
      const lv = this._levels();
      return lv[this.depth][0];
    }
    proof(index) {
      const lv = this._levels();
      const pathElements = [];
      const pathIndices = [];
      let idx = index;
      for (let d = 0; d < this.depth; d++) {
        const sib = idx ^ 1;
        pathElements.push(sib < lv[d].length ? lv[d][sib] : zeros[d]);
        pathIndices.push(idx & 1);
        idx >>= 1;
      }
      return { pathElements, pathIndices };
    }
  }

  // ---------- identite de l'electeur ----------
  const voterLeaf = (cnie, s) => H(H(cnieToField(cnie)), H(s)); // f = Poseidon(h, e)
  const nullifierOf = (s, electionId) => H(s, electionId);

  // ---------- cles de l'election ----------
  const keygen = () => {
    const sk = randScalar();
    return { sk, pk: mul(G, sk) };
  };
  const combinePk = (pks) => pks.reduce((a, b) => add(a, b), O);

  // ---------- ElGamal dans l'exposant ----------
  // Bulletin : tableau de N_SLOTS cases ; la case `choice` vaut 1.
  const encryptBallot = (choice, nbSlots, pk, rs) => {
    if (!(choice >= 0 && choice < nbSlots && nbSlots <= N_SLOTS)) throw new Error("choix hors limites");
    const v = Array.from({ length: N_SLOTS }, (_, i) => (i === choice ? 1n : 0n));
    const r = rs || Array.from({ length: N_SLOTS }, () => randScalar());
    const c1 = r.map((ri) => mul(G, ri));
    const c2 = r.map((ri, i) => add(v[i] ? G : O, mul(pk, ri)));
    return { v, r, c1, c2 };
  };

  // ---------- tricheur : chiffrement "a la facon du circuit" pour des cases NON booleennes ----------
  // Le circuit calcule v*G par interpolation lineaire (v*Gx, 1+v*(Gy-1)), qui n'est un vrai v*G
  // que pour v dans {0,1}. Sert UNIQUEMENT aux tests de triche.
  const PF = 21888242871839275222246405745257275088548364400416034343698204186575808495617n;
  const md = (x) => ((x % PF) + PF) % PF;
  const pw = (b, e) => {
    let r = 1n;
    b = md(b);
    while (e > 0n) {
      if (e & 1n) r = (r * b) % PF;
      b = (b * b) % PF;
      e >>= 1n;
    }
    return r;
  };
  const inv = (x) => pw(x, PF - 2n);
  const rawAdd = ([x1, y1], [x2, y2]) => {
    const A = 168700n, D = 168696n, t = md(D * x1 * x2 * y1 * y2);
    return [md((x1 * y2 + y1 * x2) * inv(1n + t)), md((y1 * y2 - A * x1 * x2) * inv(1n - t))];
  };
  const cheatEncrypt = (vals, pk, rs) => {
    const r = rs || Array.from({ length: N_SLOTS }, () => randScalar());
    const c1 = r.map((ri) => mul(G, ri));
    const c2 = r.map((ri, i) =>
      rawAdd([md(BigInt(vals[i]) * G[0]), md(1n + BigInt(vals[i]) * (G[1] - 1n))], mul(pk, ri))
    );
    return { v: vals.map(BigInt), r, c1, c2 };
  };

  // Entree complete du circuit de vote (noms = signaux circom).
  const buildVoteInput = ({ cnie, s, electionId, tree, index, choice, nbSlots, pk, rs }) => {
    const { v, r, c1, c2 } = encryptBallot(choice, nbSlots, pk, rs);
    const { pathElements, pathIndices } = tree.proof(index);
    return {
      root: tree.root(),
      nullifier: nullifierOf(s, electionId),
      electionId,
      nbSlots,
      pk,
      c1x: c1.map((p) => p[0]),
      c1y: c1.map((p) => p[1]),
      c2x: c2.map((p) => p[0]),
      c2y: c2.map((p) => p[1]),
      cnie: cnieToField(cnie),
      s,
      pathElements,
      pathIndices,
      v,
      r,
    };
  };

  // Ordre exact des signaux publics renvoyes par snarkjs (46 valeurs en production) :
  // [root, nullifier, electionId, nbSlots, pk.x, pk.y, c1x[..], c1y[..], c2x[..], c2y[..]]
  const votePublicSignals = (inp) =>
    [inp.root, inp.nullifier, inp.electionId, inp.nbSlots, inp.pk[0], inp.pk[1], ...inp.c1x, ...inp.c1y, ...inp.c2x, ...inp.c2y].map(String);

  // ---------- depouillement ----------
  // Ce que fait le contrat : addition case par case des bulletins chiffres.
  const accumulate = (ballots) => {
    const tot = { c1: Array(N_SLOTS).fill(O), c2: Array(N_SLOTS).fill(O) };
    for (const b of ballots)
      for (let i = 0; i < N_SLOTS; i++) {
        tot.c1[i] = add(tot.c1[i], b.c1[i]);
        tot.c2[i] = add(tot.c2[i], b.c2[i]);
      }
    return tot;
  };
  const partialDecrypt = (sk, c1) => mul(c1, sk); // D_k = sk_k * C1
  // dlog brute-force : retrouve t tel que P = t*G, t dans [0, max]
  const dlogSmall = (P, max = MAX_VOTERS) => {
    let acc = O;
    for (let t = 0; t <= max; t++) {
      if (eq(acc, P)) return t;
      acc = add(acc, G);
    }
    return null;
  };
  // t*G = C2 - sum_k D_k
  const finalizeCount = (c2, ds, max = MAX_VOTERS) => {
    let P = c2;
    for (const d of ds) P = sub(P, d);
    return { point: P, count: dlogSmall(P, max) };
  };

  const inputToJson = (o) => JSON.parse(JSON.stringify(o, (_, x) => (typeof x === "bigint" ? x.toString() : x)));

  return {
    DEPTH, N_SLOTS, MAX_VOTERS, H, L, G, O, add, mul, sub, neg, eq, zeros, MerkleTree,
    cnieToField, randScalar, voterLeaf, nullifierOf, keygen, combinePk, encryptBallot,
    buildVoteInput, cheatEncrypt, votePublicSignals, accumulate, partialDecrypt,
    finalizeCount, dlogSmall, inputToJson,
  };
}

module.exports = { init };