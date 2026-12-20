// Test "boite noire" avec de VRAIES preuves Groth16 du circuit de vote.
// On ne regarde plus les contraintes, seulement ce que verra le contrat : proof + publicSignals.
const { expect } = require("chai");
const fs = require("fs");
const path = require("path");
const snarkjs = require("snarkjs");
const { init, ROOT } = require("./helpers");

const F = path.join(ROOT, "build", "final");
const WASM = path.join(F, "vote.wasm");
const ZKEY = path.join(F, "vote.zkey");
const have = fs.existsSync(ZKEY) && fs.existsSync(WASM);

(have ? describe : describe.skip)("Preuves Groth16 reelles (vote)", function () {
  let V, vkey, inp, proof, pub;

  before(async function () {
    this.timeout(900000);
    V = await init();
    vkey = JSON.parse(fs.readFileSync(path.join(F, "vote_vkey.json")));
    const tree = new V.MerkleTree();
    const s = V.randScalar();
    const idx = tree.insert(V.voterLeaf("AB123456", s));
    tree.insert(V.voterLeaf("CD234567", V.randScalar()));
    inp = V.buildVoteInput({
      cnie: "AB123456", s, electionId: 7n, tree, index: idx, choice: 2, nbSlots: 5, pk: V.keygen().pk,
    });
    ({ proof, publicSignals: pub } = await snarkjs.groth16.fullProve(V.inputToJson(inp), WASM, ZKEY));
  });

  it("l'ordre des 46 signaux publics correspond a Docs/Interfaces.md", () => {
    expect(pub).to.have.length(46);
    expect(pub).to.deep.equal(V.votePublicSignals(inp));
  });

  it("une preuve honnete est valide", async () => {
    expect(await snarkjs.groth16.verify(vkey, pub, proof)).to.equal(true);
  });

  it("changer N'IMPORTE LEQUEL des 46 signaux publics invalide la preuve", async function () {
    this.timeout(600000);
    for (let i = 0; i < pub.length; i++) {
      const bad = pub.slice();
      bad[i] = (BigInt(bad[i]) + 1n).toString();
      expect(await snarkjs.groth16.verify(vkey, bad, proof), "signal " + i).to.equal(false);
    }
  });

  it("une preuve alteree est refusee", async () => {
    const bad = JSON.parse(JSON.stringify(proof));
    bad.pi_a[0] = (BigInt(bad.pi_a[0]) + 1n).toString();
    let ok;
    try {
      ok = await snarkjs.groth16.verify(vkey, pub, bad);
    } catch (e) {
      ok = false;
    }
    expect(ok).to.equal(false);
  });

  it("un tricheur (deux cases remplies) ne peut pas produire de preuve", async function () {
    this.timeout(600000);
    const bad = V.inputToJson(inp);
    bad.v[0] = "1";
    let threw = false;
    try {
      await snarkjs.groth16.fullProve(bad, WASM, ZKEY);
    } catch (e) {
      threw = true;
    }
    expect(threw).to.equal(true);
  });

  it("une preuve ne se transfere pas a une autre election (electionId modifie)", async () => {
    const bad = pub.slice();
    bad[2] = "8";
    expect(await snarkjs.groth16.verify(vkey, bad, proof)).to.equal(false);
  });
});