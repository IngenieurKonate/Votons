const { expect } = require("chai");
const { init, compile, accepts, clone } = require("./helpers");

describe("Circuit de vote", function () {
  let V, circuit, ctx;
  const electionId = 7n;

  before(async () => {
    V = await init();
    circuit = await compile("vote.circom");
    const tree = new V.MerkleTree();
    const voters = ["AB123456", "CD234567", "EF345678", "GH456789"].map((c) => ({ cnie: c, s: V.randScalar() }));
    voters.forEach((v) => (v.index = tree.insert(V.voterLeaf(v.cnie, v.s))));
    const { pk } = V.keygen();
    ctx = { tree, voters, pk };
  });

  // entree valide pour l'electeur n i qui choisit `choice` parmi `nbSlots`
  const good = (i = 0, choice = 1, nbSlots = 5) => {
    const v = ctx.voters[i];
    return V.buildVoteInput({ ...v, electionId, tree: ctx.tree, choice, nbSlots, pk: ctx.pk });
  };

  describe("cas valides", () => {
    it("accepte un vote normal", async () => expect(await accepts(circuit, good())).to.equal(true));
    it("accepte chaque electeur (positions 0..3 de l'arbre)", async () => {
      for (let i = 0; i < 4; i++) expect(await accepts(circuit, good(i, i % 5))).to.equal(true);
    });
    it("accepte toutes les cases d'un bulletin a 10 cases", async () => {
      for (const c of [0, 4, 9]) expect(await accepts(circuit, good(0, c, 10))).to.equal(true);
    });
    it("accepte un bulletin a 1 seule case (blanc uniquement)", async () =>
      expect(await accepts(circuit, good(0, 0, 1))).to.equal(true));
    it("accepte un electeur a l'index 5000", async () => {
      const t = new V.MerkleTree();
      const s = V.randScalar();
      t.setLeaf(5000, V.voterLeaf("ZZ999999", s));
      const inp = V.buildVoteInput({ cnie: "ZZ999999", s, electionId, tree: t, index: 5000, choice: 2, nbSlots: 4, pk: ctx.pk });
      expect(await accepts(circuit, inp)).to.equal(true);
    });
    it("accepte le dernier index (8191)", async () => {
      const t = new V.MerkleTree();
      const s = V.randScalar();
      t.setLeaf(8191, V.voterLeaf("LAST0001", s));
      const inp = V.buildVoteInput({ cnie: "LAST0001", s, electionId, tree: t, index: 8191, choice: 0, nbSlots: 3, pk: ctx.pk });
      expect(await accepts(circuit, inp)).to.equal(true);
    });
  });

  describe("tricheries : appartenance et identite", () => {
    it("refuse une racine differente", async () => {
      const i = good(); i.root = i.root + 1n;
      expect(await accepts(circuit, i)).to.equal(false);
    });
    it("refuse un electeur non inscrit (autre CNIE)", async () => {
      const i = good(); i.cnie = V.cnieToField("XX000000");
      expect(await accepts(circuit, i)).to.equal(false);
    });
    it("refuse un mauvais secret", async () => {
      const i = good(); i.s = V.randScalar();
      expect(await accepts(circuit, i)).to.equal(false);
    });
    it("refuse un chemin de Merkle falsifie (un voisin modifie)", async () => {
      const i = good(); i.pathElements[3] = i.pathElements[3] + 1n;
      expect(await accepts(circuit, i)).to.equal(false);
    });
    it("refuse un bit de chemin inverse", async () => {
      const i = good(); i.pathIndices[0] = 1 - i.pathIndices[0];
      expect(await accepts(circuit, i)).to.equal(false);
    });
    it("refuse un bit de chemin non booleen (2)", async () => {
      const i = good(); i.pathIndices[1] = 2;
      expect(await accepts(circuit, i)).to.equal(false);
    });
  });

  describe("tricheries : nullifier", () => {
    it("refuse un nullifier arbitraire", async () => {
      const i = good(); i.nullifier = 12345n;
      expect(await accepts(circuit, i)).to.equal(false);
    });
    it("refuse le nullifier d'une autre election", async () => {
      const i = good(); i.nullifier = V.nullifierOf(ctx.voters[0].s, electionId + 1n);
      expect(await accepts(circuit, i)).to.equal(false);
    });
    it("refuse un electionId different de celui du nullifier", async () => {
      const i = good(); i.electionId = electionId + 1n;
      expect(await accepts(circuit, i)).to.equal(false);
    });
    it("le meme electeur produit TOUJOURS le meme nullifier (detection du double vote)", async () => {
      expect(good(0, 0).nullifier).to.equal(good(0, 3).nullifier);
      expect(good(0, 0).nullifier).to.not.equal(good(1, 0).nullifier);
    });
  });

  describe("tricheries : contenu du bulletin", () => {
    const rebuild = (i, v) => {
      // re-chiffre un bulletin de cases arbitraires v (meme cle) pour isoler la contrainte testee
      const out = clone(i);
      out.v = v.map(BigInt);
      out.c1x = []; out.c1y = []; out.c2x = []; out.c2y = [];
      for (let k = 0; k < 10; k++) {
        const c1 = V.mul(V.G, i.r[k]);
        const vv = BigInt(v[k]);
        const c2 = V.add(vv === 0n ? V.O : V.mul(V.G, vv), V.mul(ctx.pk, i.r[k]));
        out.c1x.push(c1[0]); out.c1y.push(c1[1]); out.c2x.push(c2[0]); out.c2y.push(c2[1]);
      }
      return out;
    };
    it("refuse deux cases remplies", async () => {
      const i = rebuild(good(0, 0, 5), [1, 1, 0, 0, 0, 0, 0, 0, 0, 0]);
      expect(await accepts(circuit, i)).to.equal(false);
    });
    it("refuse un bulletin vide (aucune case)", async () => {
      const i = rebuild(good(0, 0, 5), [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
      expect(await accepts(circuit, i)).to.equal(false);
    });
    it("refuse une case a 2 (poids double)", async () => {
      const i = rebuild(good(0, 0, 5), [2, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
      expect(await accepts(circuit, i)).to.equal(false);
    });
    it("refuse une case a 2 et une a -1 (somme = 1)", async () => {
      const P = 21888242871839275222246405745257275088548364400416034343698204186575808495617n;
      const i = rebuild(good(0, 0, 5), [2, P - 1n, 0, 0, 0, 0, 0, 0, 0, 0]);
      expect(await accepts(circuit, i)).to.equal(false);
    });
    it("refuse 2 et -1 chiffres avec la formule du circuit (contrainte booleenne)", async () => {
      const P = 21888242871839275222246405745257275088548364400416034343698204186575808495617n;
      const i = clone(good(0, 0, 5));
      const e = V.cheatEncrypt([2n, P - 1n, 0n, 0n, 0n, 0n, 0n, 0n, 0n, 0n], ctx.pk, i.r);
      i.v = e.v;
      i.c1x = e.c1.map((p) => p[0]); i.c1y = e.c1.map((p) => p[1]);
      i.c2x = e.c2.map((p) => p[0]); i.c2y = e.c2.map((p) => p[1]);
      expect(await accepts(circuit, i)).to.equal(false);
    });
    it("refuse un vote sur une case inutilisee (case 7 alors que nbSlots=5)", async () => {
      const i = rebuild(good(0, 0, 5), [0, 0, 0, 0, 0, 0, 0, 1, 0, 0]);
      expect(await accepts(circuit, i)).to.equal(false);
    });
    it("refuse nbSlots = 0", async () => {
      const i = good(0, 0, 5); i.nbSlots = 0n;
      expect(await accepts(circuit, i)).to.equal(false);
    });
    it("refuse nbSlots = 11 (> 10)", async () => {
      const i = good(0, 0, 10); i.nbSlots = 11n;
      expect(await accepts(circuit, i)).to.equal(false);
    });
  });

  describe("tricheries : chiffrement", () => {
    it("refuse un C1 modifie", async () => {
      const i = good(); i.c1x[2] = i.c1x[2] + 1n;
      expect(await accepts(circuit, i)).to.equal(false);
    });
    it("refuse un C2 modifie (le relayeur change un chiffre)", async () => {
      const i = good(); i.c2y[0] = i.c2y[0] + 1n;
      expect(await accepts(circuit, i)).to.equal(false);
    });
    it("refuse l'echange de deux cases chiffrees", async () => {
      const i = good(0, 1, 5);
      [i.c2x[0], i.c2x[1]] = [i.c2x[1], i.c2x[0]];
      [i.c2y[0], i.c2y[1]] = [i.c2y[1], i.c2y[0]];
      expect(await accepts(circuit, i)).to.equal(false);
    });
    it("refuse un chiffrement fait avec une autre cle publique", async () => {
      const i = good(); i.pk = V.keygen().pk;
      expect(await accepts(circuit, i)).to.equal(false);
    });
    it("refuse un chiffrement avec r different de celui declare", async () => {
      const i = good(); i.r[4] = i.r[4] + 1n;
      expect(await accepts(circuit, i)).to.equal(false);
    });
  });
});