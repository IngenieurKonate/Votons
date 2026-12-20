// Mini-election de demonstration (sans blockchain) : prepare les fichiers pour tester scrutateur.js.
const fs = require("fs");
const path = require("path");
const { init } = require("../circuits/lib/votons");

(async () => {
  const V = await init();
  const dir = path.join(__dirname, "..", "demo");
  fs.mkdirSync(dir, { recursive: true });
  const str = (p) => p.map((x) => x.toString());

  // 3 scrutateurs : cle complete (secret) + fichier de cle publique seule
  const scr = [V.keygen(), V.keygen(), V.keygen()];
  scr.forEach((k, i) => {
    fs.writeFileSync(path.join(dir, "cle_s" + (i + 1) + ".json"), JSON.stringify({ sk: k.sk.toString(), pk: str(k.pk) }, null, 2));
    fs.writeFileSync(path.join(dir, "pk" + (i + 1) + ".json"), JSON.stringify({ pk: str(k.pk) }, null, 2));
  });
  const PK = V.combinePk(scr.map((k) => k.pk));

  // 12 electeurs, 5 cases (4 candidats + blanc)
  const nbSlots = 5, N = 12;
  const verite = Array(10).fill(0);
  const bulletins = [];
  for (let i = 0; i < N; i++) {
    const choix = Math.floor(Math.random() * nbSlots);
    verite[choix]++;
    bulletins.push(V.encryptBallot(choix, nbSlots, PK));
  }
  const tot = V.accumulate(bulletins);
  fs.writeFileSync(
    path.join(dir, "totaux.json"),
    JSON.stringify({ c1: tot.c1.map(str), c2: tot.c2.map(str) }, null, 2)
  );
  fs.writeFileSync(path.join(dir, "verite.json"), JSON.stringify({ resultats: verite }));
  console.log("Demo prete dans le dossier demo\\ (" + N + " votes). Resultat reel :", JSON.stringify(verite));
  process.exit(0);
})();