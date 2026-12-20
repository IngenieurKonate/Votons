// Test de mutation du circuit de vote : on supprime UNE contrainte, et on verifie
// qu'une triche passe alors (donc que nos tests detectent le trou).
const fs = require("fs");
const path = require("path");
process.env.PATH = path.join(__dirname, "../bin") + path.delimiter + process.env.PATH;
const { wasm } = require("circom_tester");
const { init } = require("../circuits/lib/votons");

const ROOT = path.join(__dirname, "..");
const SRC = fs.readFileSync(path.join(ROOT, "circuits/vote_lib.circom"), "utf8");

const MUTANTS = [
  ["racine non verifiee", "mp.root === root;"],
  ["nullifier non verifie", "nf.out === nullifier;"],
  ["somme des cases non contrainte a 1", "sum[nSlots] === 1;"],
  ["cases non booleennes", "v[i] * (v[i] - 1) === 0;"],
  ["cases hors nbSlots autorisees", "masked[i] === 0;"],
  ["nbSlots <= 10 non verifie", "nbOk.out === 1;"],
  ["nbSlots >= 1 non verifie", "nbPos.out === 1;"],
  ["bit de chemin non booleen autorise", "pathIndex * (pathIndex - 1) === 0;"],
  ["C1 non verifie", "enc[i].c1[0] === c1x[i];"],
  ["C2 non verifie", "enc[i].c2[0] === c2x[i];"],
];

(async () => {
  const V = await init();
  const tree = new V.MerkleTree();
  const s = V.randScalar();
  const idx = tree.insert(V.voterLeaf("AB123456", s));
  const pk = V.keygen().pk;
  const base = () =>
    V.buildVoteInput({ cnie: "AB123456", s, electionId: 7n, tree, index: idx, choice: 1, nbSlots: 5, pk });
  const P = 21888242871839275222246405745257275088548364400416034343698204186575808495617n;

  const reenc = (i, v) => {
    i.v = v.map(BigInt);
    i.c1x = []; i.c1y = []; i.c2x = []; i.c2y = [];
    for (let k = 0; k < 10; k++) {
      const c1 = V.mul(V.G, i.r[k]);
      const vv = BigInt(v[k]);
      const c2 = V.add(vv === 0n ? V.O : V.mul(V.G, vv), V.mul(pk, i.r[k]));
      i.c1x.push(c1[0]); i.c1y.push(c1[1]); i.c2x.push(c2[0]); i.c2y.push(c2[1]);
    }
    return i;
  };

  const cheats = {
    "mauvaise racine": (i) => { i.root += 1n; return i; },
    "mauvais nullifier": (i) => { i.nullifier += 1n; return i; },
    "2 cases": (i) => reenc(i, [1, 1, 0, 0, 0, 0, 0, 0, 0, 0]),
    "0 case": (i) => reenc(i, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    "case = 2": (i) => reenc(i, [2, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    "2 et -1": (i) => reenc(i, [2, P - 1n, 0, 0, 0, 0, 0, 0, 0, 0]),
    "2 et -1, chiffres comme le circuit": (i) => {
      const e = V.cheatEncrypt([2n, P - 1n, 0n, 0n, 0n, 0n, 0n, 0n, 0n, 0n], pk, i.r);
      i.v = e.v;
      i.c1x = e.c1.map((p) => p[0]); i.c1y = e.c1.map((p) => p[1]);
      i.c2x = e.c2.map((p) => p[0]); i.c2y = e.c2.map((p) => p[1]);
      return i;
    },
    "case inutilisee": (i) => reenc(i, [0, 0, 0, 0, 0, 0, 0, 1, 0, 0]),
    "nbSlots=0": (i) => { i.nbSlots = 0n; return i; },
    "nbSlots=11": (i) => { i.nbSlots = 11n; return i; },
    "C1 modifie": (i) => { i.c1x[0] += 1n; return i; },
    "C2 modifie": (i) => { i.c2x[0] += 1n; return i; },
    "bit de chemin = 2": (i) => { i.pathIndices[1] = 2; return i; },
  };

  const accepts = async (c, inp) => {
    try {
      const w = await c.calculateWitness(inp, true);
      await c.checkConstraints(w);
      return true;
    } catch (e) {
      return false;
    }
  };

  fs.mkdirSync(path.join(ROOT, "build/mutants"), { recursive: true });
  let killed = 0;
  for (let m = 0; m < MUTANTS.length; m++) {
    const [name, line] = MUTANTS[m];
    if (!SRC.includes(line)) throw new Error("ligne introuvable : " + line);
    const mutSrc = SRC.replace(line, "// MUTANT: " + line);
    const file = path.join(ROOT, "circuits/.mutant_" + m + ".circom");
    const lib = path.join(ROOT, "circuits/.mutant_" + m + "_lib.circom");
    fs.writeFileSync(lib, mutSrc);
    fs.writeFileSync(
      file,
      'pragma circom 2.2.3;\ninclude ".mutant_' + m + '_lib.circom";\n' +
        "component main {public [root, nullifier, electionId, nbSlots, pk, c1x, c1y, c2x, c2y]} = Vote(13, 10);\n"
    );
    const c = await wasm(file, {
      include: path.join(ROOT, "node_modules"),
      output: path.join(ROOT, "build/mutants/m" + m),
    });
    const caught = [];
    for (const [cn, f] of Object.entries(cheats)) if (await accepts(c, f(base()))) caught.push(cn);
    fs.unlinkSync(file);
    fs.unlinkSync(lib);
    const status = caught.length ? "TUE   " : "SURVIT";
    if (caught.length) killed++;
    console.log(
      status + " " + name.padEnd(40) +
        (caught.length ? " -> triche acceptee : " + caught.join(", ") : " -> aucune triche ne passe")
    );
  }
  console.log("\nScore de mutation : " + killed + "/" + MUTANTS.length);
  process.exit(0);
})();