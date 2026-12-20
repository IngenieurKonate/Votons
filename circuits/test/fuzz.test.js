// Tests a proprietes (fast-check) : des centaines de cas aleatoires.
const { expect } = require("chai");
const fc = require("fast-check");
const { init, compile, accepts, clone } = require("./helpers");

describe("Tests a proprietes (fuzz)", function () {
  let V, voteC;
  before(async () => {
    V = await init();
    voteC = await compile("vote.circom");
  });

  it("homomorphisme : dechiffrer la somme des bulletins = somme des choix", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 10 }),
        fc.array(fc.nat(9), { minLength: 0, maxLength: 25 }),
        async (nb, raw) => {
          const k = [V.keygen(), V.keygen(), V.keygen()];
          const PK = V.combinePk(k.map((x) => x.pk));
          const choices = raw.map((c) => c % nb);
          const truth = Array(10).fill(0);
          choices.forEach((c) => truth[c]++);
          const tot = V.accumulate(choices.map((c) => V.encryptBallot(c, nb, PK)));
          const got = tot.c2.map(
            (c2, i) => V.finalizeCount(c2, k.map((x) => V.partialDecrypt(x.sk, tot.c1[i])), 30).count
          );
          expect(got).to.deep.equal(truth);
        }
      ),
      { numRuns: 30 }
    );
  }).timeout(600000);

  it("l'ordre des bulletins n'influe pas sur le total", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(fc.nat(4), { minLength: 2, maxLength: 8 }), async (cs) => {
        const { pk } = V.keygen();
        const bs = cs.map((c) => V.encryptBallot(c, 5, pk));
        const a = V.accumulate(bs);
        const b = V.accumulate([...bs].reverse());
        expect(a.c2).to.deep.equal(b.c2);
        expect(a.c1).to.deep.equal(b.c1);
      }),
      { numRuns: 40 }
    );
  });

  it("un meme vote chiffre deux fois donne deux chiffres differents", () => {
    const { pk } = V.keygen();
    const a = V.encryptBallot(1, 5, pk);
    const b = V.encryptBallot(1, 5, pk);
    expect(a.c2[1]).to.not.deep.equal(b.c2[1]);
  });

  it("circuit : accepte un cas aleatoire ; refuse apres modification d'un seul signal public", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 10 }),
        fc.nat(9),
        fc.nat(6000),
        fc.integer({ min: 0, max: 45 }),
        async (nb, c0, idx, field) => {
          const choice = c0 % nb;
          const s = V.randScalar();
          const t = new V.MerkleTree();
          t.setLeaf(idx, V.voterLeaf("FZ" + idx, s));
          const inp = V.buildVoteInput({
            cnie: "FZ" + idx, s, electionId: 3n, tree: t, index: idx, choice, nbSlots: nb, pk: V.keygen().pk,
          });
          expect(await accepts(voteC, inp)).to.equal(true);
          const pub = [
            ["root"], ["nullifier"], ["electionId"], ["nbSlots"], ["pk", 0], ["pk", 1],
            ...["c1x", "c1y", "c2x", "c2y"].flatMap((n) => [...Array(10)].map((_, i) => [n, i])),
          ][field];
          const bad = clone(inp);
          if (pub.length === 1) bad[pub[0]] += 1n;
          else bad[pub[0]][pub[1]] += 1n;
          expect(await accepts(voteC, bad), "modification du signal public numero " + field).to.equal(false);
        }
      ),
      { numRuns: 8 }
    );
  }).timeout(600000);
});