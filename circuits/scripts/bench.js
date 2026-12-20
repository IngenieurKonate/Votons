// Mesures pour le rapport : temps de creation/verification des preuves, tailles de fichiers.
// Usage : node scripts\bench.js [nombre_de_passages]
const fs = require("fs");
const os = require("os");
const path = require("path");
const snarkjs = require("snarkjs");
const { init } = require("../circuits/lib/votons");

const ROOT = path.join(__dirname, "..");
const F = path.join(ROOT, "build", "final");
const ms = (t0) => Number(process.hrtime.bigint() - t0) / 1e6;
const ko = (f) => Math.round(fs.statSync(f).size / 1024) + " Ko";
const avg = (a) => Math.round(a.reduce((x, y) => x + y, 0) / a.length);

(async () => {
  const runs = Number(process.argv[2] || 3);
  const V = await init();
  const out = {};
  const wtns = path.join(os.tmpdir(), "votons_w.wtns");

  // ---- circuit de vote ----
  const tree = new V.MerkleTree();
  const s = V.randScalar();
  const idx = tree.insert(V.voterLeaf("AB123456", s));
  const inp = V.inputToJson(
    V.buildVoteInput({ cnie: "AB123456", s, electionId: 1n, tree, index: idx, choice: 1, nbSlots: 5, pk: V.keygen().pk })
  );
  const vkeyV = JSON.parse(fs.readFileSync(path.join(F, "vote_vkey.json")));
  const tw = [], tp = [], tv = [];
  let proof, pub;
  for (let i = 0; i < runs; i++) {
    let t = process.hrtime.bigint();
    await snarkjs.wtns.calculate(inp, path.join(F, "vote.wasm"), wtns);
    tw.push(ms(t));
    t = process.hrtime.bigint();
    ({ proof, publicSignals: pub } = await snarkjs.groth16.prove(path.join(F, "vote.zkey"), wtns));
    tp.push(ms(t));
    t = process.hrtime.bigint();
    if (!(await snarkjs.groth16.verify(vkeyV, pub, proof))) throw new Error("preuve invalide");
    tv.push(ms(t));
  }
  out.vote = {
    contraintes: 72483,
    signaux_publics: pub.length,
    temoin_ms: avg(tw),
    preuve_ms: avg(tp),
    verification_ms: avg(tv),
    zkey: ko(path.join(F, "vote.zkey")),
    wasm: ko(path.join(F, "vote.wasm")),
    taille_preuve_octets: JSON.stringify(proof).length,
  };

  // ---- circuit de dechiffrement ----
  const { sk, pk } = V.keygen();
  const c1 = V.mul(V.G, V.randScalar());
  const dIn = V.inputToJson({ c1, pk, d: V.partialDecrypt(sk, c1), sk });
  const vkeyD = JSON.parse(fs.readFileSync(path.join(F, "decrypt_vkey.json")));
  const dp = [], dv = [];
  for (let i = 0; i < runs; i++) {
    let t = process.hrtime.bigint();
    const r = await snarkjs.groth16.fullProve(dIn, path.join(F, "decrypt.wasm"), path.join(F, "decrypt.zkey"));
    dp.push(ms(t));
    t = process.hrtime.bigint();
    if (!(await snarkjs.groth16.verify(vkeyD, r.publicSignals, r.proof))) throw new Error("preuve invalide");
    dv.push(ms(t));
  }
  out.decrypt = {
    contraintes: 6359,
    preuve_complete_ms: avg(dp),
    verification_ms: avg(dv),
    zkey: ko(path.join(F, "decrypt.zkey")),
    wasm: ko(path.join(F, "decrypt.wasm")),
  };

  // ---- recherche du nombre de voix hors chaine (essai de 0 a 8192) ----
  const t0 = process.hrtime.bigint();
  V.dlogSmall(V.mul(V.G, 8192n), 8192);
  out.recherche_8192_ms = Math.round(ms(t0));

  out.machine = {
    processeur: os.cpus()[0].model,
    coeurs: os.cpus().length,
    ram_Go: Math.round(os.totalmem() / 1073741824),
    node: process.version,
    passages: runs,
  };
  fs.writeFileSync(path.join(ROOT, "build", "bench.json"), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
  process.exit(0);
})();