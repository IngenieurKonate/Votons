// Vraie preuve Groth16 du circuit de dechiffrement : creation, verification, tentatives de triche.
const snarkjs = require("snarkjs");
const fs = require("fs");
const path = require("path");
const { init } = require("../circuits/lib/votons.js");

const F = path.join(__dirname, "..", "build", "final");
const wasm = path.join(F, "decrypt.wasm");
const zkey = path.join(F, "decrypt.zkey");

(async () => {
  const V = await init();
  const { sk, pk } = V.keygen();
  const c1 = V.mul(V.G, V.randScalar());
  const d = V.partialDecrypt(sk, c1);
  const inp = V.inputToJson({ c1, pk, d, sk });
  const vk = JSON.parse(fs.readFileSync(path.join(F, "decrypt_vkey.json")));

  // 1. preuve honnete
  let t = Date.now();
  const { proof, publicSignals: pub } = await snarkjs.groth16.fullProve(inp, wasm, zkey);
  const tProve = Date.now() - t;
  t = Date.now();
  const ok = await snarkjs.groth16.verify(vk, pub, proof);
  const tVerify = Date.now() - t;
  console.log("1. preuve honnete : creation " + tProve + " ms, verification " + tVerify + " ms");
  console.log("   preuve valide :", ok, "| nombre de signaux publics :", pub.length);

  // 2. ordre des signaux publics = ordre annonce dans Interfaces.md
  const attendu = V.inputToJson([c1[0], c1[1], pk[0], pk[1], d[0], d[1]]);
  console.log("2. ordre des 6 signaux conforme :", JSON.stringify(attendu) === JSON.stringify(pub));

  // 3. modifier chaque signal public doit invalider la preuve
  let tousRefuses = true;
  for (let i = 0; i < pub.length; i++) {
    const bad = pub.slice();
    bad[i] = (BigInt(bad[i]) + 1n).toString();
    if (await snarkjs.groth16.verify(vk, bad, proof)) tousRefuses = false;
  }
  console.log("3. chaque signal public modifie => preuve refusee :", tousRefuses);

  // 4. un tricheur (part falsifiee) ne peut pas fabriquer de preuve
  let impossible = false;
  try {
    const faux = { ...inp, d: [inp.d[0], (BigInt(inp.d[1]) + 1n).toString()] };
    await snarkjs.groth16.fullProve(faux, wasm, zkey);
  } catch (e) {
    impossible = true;
  }
  console.log("4. part falsifiee => impossible de prouver :", impossible);

  // 5. donnees d'appel pour le contrat Solidity
  const calldata = await snarkjs.groth16.exportSolidityCallData(proof, pub);
  fs.writeFileSync(path.join(__dirname, "..", "build", "decrypt_calldata_example.txt"), calldata);
  console.log("5. exemple d'appel Solidity ecrit dans build\\decrypt_calldata_example.txt");
  process.exit(0);
})();