// Election complete : 20 electeurs, 3 scrutateurs, sans blockchain.
// Meme logique que le contrat (addition des bulletins chiffres).
const { expect } = require("chai");
const { init, compile, accepts } = require("./helpers");

describe("Election complete : 20 electeurs, 3 scrutateurs, 5 cases (4 candidats + blanc)", function () {
  let V, voteC, decC;
  before(async () => {
    V = await init();
    voteC = await compile("vote.circom");
    decC = await compile("decrypt.circom");
  });

  it("le resultat dechiffre = resultat reel, et chaque vote passe le circuit", async () => {
    const electionId = 42n, nbSlots = 5, N = 20;
    const scr = [V.keygen(), V.keygen(), V.keygen()];
    const PK = V.combinePk(scr.map((x) => x.pk));
    const tree = new V.MerkleTree();
    const voters = Array.from({ length: N }, (_, i) => ({ cnie: "TT" + String(100000 + i), s: V.randScalar() }));
    voters.forEach((v) => (v.index = tree.insert(V.voterLeaf(v.cnie, v.s))));

    const truth = Array(10).fill(0), ballots = [], used = new Set();
    for (const v of voters) {
      const choice = Math.floor(Math.random() * nbSlots);
      const inp = V.buildVoteInput({ ...v, electionId, tree, choice, nbSlots, pk: PK });
      expect(await accepts(voteC, inp)).to.equal(true);
      expect(used.has(inp.nullifier), "nullifier unique").to.equal(false);
      used.add(inp.nullifier);
      truth[choice]++;
      ballots.push({
        c1: inp.c1x.map((x, i) => [x, inp.c1y[i]]),
        c2: inp.c2x.map((x, i) => [x, inp.c2y[i]]),
      });
    }
    const tot = V.accumulate(ballots);
    const result = [];
    for (let i = 0; i < 10; i++) {
      const ds = scr.map((k) => V.partialDecrypt(k.sk, tot.c1[i]));
      if (!(tot.c1[i][0] === 0n))
        for (let k = 0; k < 3; k++)
          expect(await accepts(decC, { c1: tot.c1[i], pk: scr[k].pk, d: ds[k], sk: scr[k].sk })).to.equal(true);
      result.push(V.finalizeCount(tot.c2[i], ds).count);
    }
    expect(result).to.deep.equal(truth);
    expect(result.reduce((a, b) => a + b, 0)).to.equal(N);
  });

  it("avec seulement 2 scrutateurs sur 3, le resultat est illisible (il faut les 3)", async () => {
    const scr = [V.keygen(), V.keygen(), V.keygen()];
    const PK = V.combinePk(scr.map((x) => x.pk));
    const b = V.encryptBallot(0, 3, PK);
    const tot = V.accumulate([b]);
    const ds = scr.slice(0, 2).map((k) => V.partialDecrypt(k.sk, tot.c1[0]));
    expect(V.finalizeCount(tot.c2[0], ds, 8192).count).to.equal(null);
  });

  it("une part falsifiee donne un resultat introuvable (le contrat le refuserait)", async () => {
    const scr = [V.keygen(), V.keygen(), V.keygen()];
    const PK = V.combinePk(scr.map((x) => x.pk));
    const tot = V.accumulate([V.encryptBallot(0, 3, PK)]);
    const ds = scr.map((k) => V.partialDecrypt(k.sk, tot.c1[0]));
    ds[1] = V.add(ds[1], V.G);
    const r = V.finalizeCount(tot.c2[0], ds, 8192).count;
    expect(r).to.not.equal(1);
  });

  it("une election sans aucun vote : totaux = element neutre (cas limite)", () => {
    const tot = V.accumulate([]);
    expect(tot.c1[0]).to.deep.equal([0n, 1n]);
    expect(V.finalizeCount(tot.c2[0], []).count).to.equal(0);
  });
});