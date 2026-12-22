// Test de mutation du circuit de vote, idée de Michel : on retire UNE règle du circuit, puis on vérifie
// qu'une triche passe alors. Si aucune triche ne passe sans cette règle, nos tests ne la surveillent pas.
// Commande :  node circuits/scripts/mutation.mjs
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import * as C from "../../shared/crypto/calculs.mjs";
import { entreeVote } from "../../shared/crypto/preuves.mjs";
import { BUILD, RACINE } from "./compiler.mjs";

const { wasm } = createRequire(import.meta.url)("circom_tester");
process.env.PATH = path.join(RACINE, "circuits/bin") + path.delimiter + process.env.PATH;
const SOURCE = fs.readFileSync(path.join(RACINE, "circuits/src/vote_lib.circom"), "utf8");
const CIRCOM = fs.existsSync(path.join(RACINE, "circuits/bin/circom.exe")) ? path.join(RACINE, "circuits/bin/circom.exe") : "circom";

// [nom de la règle, ligne retirée]
const MUTANTS = [
  ["racine vérifiée", "chemin.racine === racine;"],
  ["nullifier vérifié", "n.out === nullifier;"],
  ["une seule case remplie", "total[maxCases] === 1;"],
  ["choix égal à 0 ou 1", "choix[i] * (choix[i] - 1) === 0;"],
  ["pas de vote hors du bulletin", "horsBulletin[i] === 0;"],
  ["nbCases au plus 10", "pasTrop.out === 1;"],
  ["nbCases au moins 1", "auMoinsUne.out === 1;"],
  ["direction égale à 0 ou 1", "direction * (direction - 1) === 0;"],
  ["A vérifié", "chiffre[i].A[0] === bulletin[i][0];"],
  ["B vérifié", "chiffre[i].B[1] === bulletin[i][3];"],
];

const pk = C.creerCleScrutateur().pk;
const awa = { cnie: "AB123456", secret: C.creerSecret() };
const feuilles = [C.calculerFeuille(C.encoderCnie(awa.cnie), C.empreinteSecret(awa.secret))];
const base = await entreeVote({ ...awa, idElection: 7n, feuilles, nbCases: 5, pk, numeroCase: 1 });
const P = C.P;
const avecChoix = (e, choix) => ({ ...e, choix: choix.map(BigInt), bulletin: choix.map((v, i) => C.chiffrerCase(BigInt(v), e.alea[i], pk)) });
const mod = (x) => ((x % P) + P) % P;
// Inverse modulo P (petit théorème de Fermat) : x^(P-2)
function inverse(x) {
  let resultat = 1n, base = mod(x), e = P - 2n;
  for (; e > 0n; e >>= 1n, base = (base * base) % P) if (e & 1n) resultat = (resultat * base) % P;
  return resultat;
}

const TRICHES = {
  "mauvaise racine": (e) => ({ ...e, racine: e.racine + 1n }),
  "mauvais nullifier": (e) => ({ ...e, nullifier: e.nullifier + 1n }),
  "2 cases": (e) => avecChoix(e, [1, 1, 0, 0, 0, 0, 0, 0, 0, 0]),
  "aucune case": (e) => avecChoix(e, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
  "2 et -1 avec la formule du circuit": (e) => {
    const choix = [2n, P - 1n, ...Array(8).fill(0n)];
    const bulletin = choix.map((v, i) => [
      ...C.multiplier(e.alea[i], C.G),
      ...C.additionner([mod(v * C.G[0]), mod(1n + v * (C.G[1] - 1n))], C.multiplier(e.alea[i], pk)),
    ]);
    return { ...e, choix, bulletin };
  },
  "case non utilisée": (e) => avecChoix(e, [0, 0, 0, 0, 0, 0, 0, 1, 0, 0]),
  "nbCases = 0": (e) => ({ ...avecChoix(e, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), nbCases: 0n }),
  "nbCases = 11": (e) => ({ ...e, nbCases: 11n }),
  "A modifié": (e) => ({ ...e, bulletin: e.bulletin.map((c, i) => (i ? c : [c[0] + 1n, ...c.slice(1)])) }),
  "B modifié": (e) => ({ ...e, bulletin: e.bulletin.map((c, i) => (i ? c : [...c.slice(0, 3), c[3] + 1n])) }),
  "direction égale à 2": (e) => ({ ...e, directions: e.directions.map((d, i) => (i ? d : d + 2n)) }),
  // Un intrus NON inscrit vise le nœud du premier niveau (la feuille d'Awa et la place vide à côté).
  // Avec une direction d quelconque, le circuit calcule (n + d·(v - n), v - d·(v - n)) : l'intrus choisit
  // v et d pour retomber exactement sur ce nœud, puis reprend le vrai chemin d'Awa jusqu'à la racine.
  "intrus avec une direction qui n'est ni 0 ni 1": (e) => {
    const intrus = { cnie: "XX000000", secret: 999n };
    const n = C.calculerFeuille(C.encoderCnie(intrus.cnie), C.empreinteSecret(intrus.secret));
    const [gauche, droite] = [feuilles[0], e.voisins[0]];
    const v = mod(gauche + droite - n);
    const d = mod((gauche - n) * inverse(mod(v - n)));
    return {
      ...e,
      cnie: C.encoderCnie(intrus.cnie),
      secret: intrus.secret,
      nullifier: C.calculerNullifier(intrus.secret, e.idElection),
      voisins: [v, ...e.voisins.slice(1)],
      directions: [d, ...e.directions.slice(1)],
    };
  },
};

// Règles en double : une autre règle bloque déjà toutes les triches possibles sans elles
const EN_DOUBLE = {
  "nbCases au moins 1": "avec 0 case, aucune case ne peut valoir 1, donc « une seule case remplie » refuse déjà",
};

async function accepte(circuit, entree) {
  try {
    await circuit.checkConstraints(await circuit.calculateWitness(entree, true));
    return true;
  } catch {
    return false;
  }
}

let detectes = 0;
for (const [m, [nom, ligne]] of MUTANTS.entries()) {
  if (!SOURCE.includes(ligne)) throw new Error(`Ligne introuvable : ${ligne}`);
  const dossier = path.join(BUILD, "mutants", `m${m}`);
  fs.mkdirSync(dossier, { recursive: true });
  fs.writeFileSync(path.join(dossier, "vote_lib.circom"), SOURCE.replace(ligne, `// RETIRÉE : ${ligne}`));
  const principal = path.join(dossier, "mutant.circom");
  fs.writeFileSync(principal, fs.readFileSync(path.join(RACINE, "circuits/src/vote.circom"), "utf8"));
  execFileSync(CIRCOM, [principal, "--wasm", "--r1cs", "--sym", "-l", path.join(RACINE, "node_modules"), "-o", dossier]);
  const circuit = await wasm(principal, { output: dossier, recompile: false });
  // Garde-fou : sans lui, un outil cassé qui refuse tout ferait croire que chaque règle est inutile
  if (!(await accepte(circuit, base))) throw new Error(`Mutant ${m} : il refuse même un vote honnête`);
  const passees = [];
  for (const [triche, fabriquer] of Object.entries(TRICHES)) if (await accepte(circuit, fabriquer(base))) passees.push(triche);
  if (passees.length || EN_DOUBLE[nom]) detectes++;
  const etat = passees.length ? "DÉTECTÉE   " : EN_DOUBLE[nom] ? "EN DOUBLE  " : "NON VUE    ";
  const detail = passees.length ? ` : passe → ${passees.join(", ")}` : EN_DOUBLE[nom] ? ` : ${EN_DOUBLE[nom]}` : "";
  console.log(`${etat} sans « ${nom} »${detail}`);
}
console.log(`\nRègles vérifiées : ${detectes} / ${MUTANTS.length}`);
process.exit(detectes === MUTANTS.length ? 0 : 1);
