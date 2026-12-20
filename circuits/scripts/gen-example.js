// Genere un exemple d'entree du circuit de vote (pour Bachirou)
// et les signaux publics attendus (pour Karamo).
// Usage : node scripts\gen-example.js
const fs = require("fs");
const path = require("path");
const { init } = require("../circuits/lib/votons");

(async () => {
  const V = await init();
  const electionId = 1n;
  const nbSlots = 5;

  // Arbre avec 3 electeurs fictifs
  const tree = new V.MerkleTree();
  const voters = ["AB123456", "CD234567", "EF345678"].map((cnie) => ({ cnie, s: V.randScalar() }));
  voters.forEach((v) => (v.index = tree.insert(V.voterLeaf(v.cnie, v.s))));

  // Cle publique commune des 3 scrutateurs
  const scr = [V.keygen(), V.keygen(), V.keygen()];
  const pk = V.combinePk(scr.map((k) => k.pk));

  // Le premier electeur vote pour le candidat n 1
  const inp = V.buildVoteInput({ ...voters[0], electionId, tree, choice: 1, nbSlots, pk });

  const dir = path.join(__dirname, "..", "build");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "example_vote_input.json"), JSON.stringify(V.inputToJson(inp), null, 2));
  fs.writeFileSync(path.join(dir, "example_public_signals.json"), JSON.stringify(V.votePublicSignals(inp), null, 2));

  console.log("OK : build\\example_vote_input.json et build\\example_public_signals.json");
  console.log("racine :", inp.root.toString());
  console.log("nullifier :", inp.nullifier.toString());
  console.log("nombre de signaux publics :", V.votePublicSignals(inp).length);
  process.exit(0);
})();