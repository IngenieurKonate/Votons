// Outil du scrutateur (Votons). Commandes :
//   node scripts\scrutateur.js keygen <fichier_secret.json>
//        cree un morceau de cle : ecrit sk (SECRET) et pk dans le fichier, affiche seulement pk.
//   node scripts\scrutateur.js combine-pk <pk1.json> <pk2.json> <pk3.json>
//        affiche PK = PK1 + PK2 + PK3 (cle publique commune de l'election).
//   node scripts\scrutateur.js decrypt <fichier_secret.json> <totaux.json> <dossier_sortie>
//        pour chaque case du total chiffre : part D_k = sk * C1 et preuve ZK (circuit decrypt).
//   node scripts\scrutateur.js tally <totaux.json> <dossier_parts_1> <dossier_parts_2> ...
//        combine les parts, retrouve le nombre de voix par case.
// Format de totaux.json : { "c1": [[x,y] x10], "c2": [[x,y] x10] } (nombres decimaux en chaines)
const fs = require("fs");
const path = require("path");
const snarkjs = require("snarkjs");
const { init } = require("../circuits/lib/votons");

const ROOT = path.join(__dirname, "..");
const FINAL = path.join(ROOT, "build", "final");
const big = (p) => p.map((x) => BigInt(x));
const str = (p) => p.map((x) => x.toString());

async function main() {
  const [cmd, ...a] = process.argv.slice(2);
  const V = await init();

  if (cmd === "keygen") {
    const { sk, pk } = V.keygen();
    fs.writeFileSync(a[0], JSON.stringify({ sk: sk.toString(), pk: str(pk) }, null, 2));
    console.log(JSON.stringify({ pk: str(pk) }));
  } else if (cmd === "combine-pk") {
    const pks = a.map((f) => big(JSON.parse(fs.readFileSync(f)).pk));
    console.log(JSON.stringify({ PK: str(V.combinePk(pks)) }));
  } else if (cmd === "decrypt") {
    const [keyFile, totFile, outDir] = a;
    const { sk, pk } = JSON.parse(fs.readFileSync(keyFile));
    const tot = JSON.parse(fs.readFileSync(totFile));
    fs.mkdirSync(outDir, { recursive: true });
    const wasm = path.join(FINAL, "decrypt.wasm");
    const zkey = path.join(FINAL, "decrypt.zkey");
    for (let i = 0; i < tot.c1.length; i++) {
      const c1 = big(tot.c1[i]);
      // Cas limite : aucun vote -> C1 = element neutre (0,1) ; pas de preuve, le total est 0.
      if (c1[0] === 0n && c1[1] === 1n) {
        fs.writeFileSync(path.join(outDir, "part_" + i + ".json"), JSON.stringify({ D: ["0", "1"], skipped: true }));
        continue;
      }
      const D = V.partialDecrypt(BigInt(sk), c1);
      const input = { c1: str(c1), pk, d: str(D), sk };
      const { proof, publicSignals } = await snarkjs.groth16.fullProve(input, wasm, zkey);
      fs.writeFileSync(
        path.join(outDir, "part_" + i + ".json"),
        JSON.stringify({ D: str(D), proof, publicSignals })
      );
      console.error("case " + i + " : part + preuve OK");
    }
  } else if (cmd === "tally") {
    const [totFile, ...dirs] = a;
    const tot = JSON.parse(fs.readFileSync(totFile));
    const res = [];
    for (let i = 0; i < tot.c1.length; i++) {
      const ds = dirs.map((d) => big(JSON.parse(fs.readFileSync(path.join(d, "part_" + i + ".json"))).D));
      const { count } = V.finalizeCount(big(tot.c2[i]), ds);
      res.push(count);
    }
    console.log(JSON.stringify({ resultats: res }));
  } else {
    console.error("commandes : keygen | combine-pk | decrypt | tally (voir l'en-tete du fichier)");
    process.exit(1);
  }
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});