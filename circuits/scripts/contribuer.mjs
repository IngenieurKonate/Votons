// Cérémonie des clés : ajoute VOTRE contribution aux clés de preuve des deux circuits.
// Les membres passent l'un après l'autre, jamais en même temps.
//
//   1. git pull                                  (avoir les clés du membre d'avant)
//   2. npm run circuits:contribuer -- VotrePrenom
//   3. git add shared/zk blockchain/contracts
//      git commit -m "Ajoute la contribution de VotrePrenom aux clés"
//      git push
//   4. Gardez les empreintes affichées, puis prévenez le membre suivant.
//
// Pas besoin de circom ni du fichier ptau : seulement des clés de shared/zk.
// Le hasard vient de l'ordinateur et n'est gardé nulle part : c'est lui qu'il faut oublier.
// Le script réécrit aussi vote.vkey.json, decrypt.vkey.json et les deux contrats
// vérificateurs, pour qu'ils suivent toujours les nouvelles clés.
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import * as snarkjs from "snarkjs";
import { RACINE } from "./compiler.mjs";
import { CIRCUITS, ecrireVerification, formaterEmpreinte, journal, logger, ZK } from "./livraison.mjs";

const nom = process.argv.slice(2).join(" ").trim();
if (!/^[\p{L}][\p{L} .'-]{1,39}$/u.test(nom))
  throw new Error('Donnez votre prénom : npm run circuits:contribuer -- VotrePrenom');

// Contribuer sur des clés en retard créerait deux suites de contributions qui ne se rejoignent pas
function verifierGit() {
  const git = (...args) => execFileSync("git", args, { cwd: RACINE, encoding: "utf8", stdio: "pipe" }).trim();
  let modifie, enRetard;
  try {
    git("fetch", "--quiet");
    modifie = git("status", "--porcelain", "shared/zk", "blockchain/contracts");
    enRetard = Number(git("rev-list", "--count", "HEAD..@{upstream}"));
  } catch {
    journal("Attention : impossible de vérifier avec git que vos clés sont à jour. Assurez-vous d'avoir fait git pull.\n");
    return;
  }
  if (modifie) throw new Error("shared/zk ou blockchain/contracts a des changements non commités. Commitez ou annulez-les d'abord.");
  if (enRetard > 0) throw new Error(`Votre branche a ${enRetard} commit(s) de retard : faites d'abord git pull.`);
}

verifierGit();
const empreintes = [];
for (const circuit of CIRCUITS) {
  const zkey = path.join(ZK, `${circuit.nom}.zkey`);
  const nouvelle = `${zkey}.nouvelle`;
  if (!fs.existsSync(zkey)) throw new Error(`Fichier manquant : ${zkey}`);

  journal(`${circuit.nom} : contribution de ${nom}...`);
  const debut = Date.now();
  const hasard = crypto.randomBytes(64).toString("hex");
  const empreinte = await snarkjs.zKey.contribute(zkey, nouvelle, `Votons, ${nom}`, hasard, logger);
  fs.renameSync(nouvelle, zkey);
  await ecrireVerification(circuit);
  journal(`${circuit.nom} : fait (${Math.round((Date.now() - debut) / 1000)} s)\n`);
  empreintes.push({ circuit: circuit.nom, lignes: formaterEmpreinte(empreinte) });
}

// La trace de la cérémonie, gardée avec les clés
const trace = path.join(ZK, "ceremonie.md");
if (!fs.existsSync(trace))
  fs.writeFileSync(trace, "# Cérémonie des clés\n\nUne ligne par contribution. `npm run circuits:verifier` doit retrouver chaque empreinte.\n\n| Date | Membre | Circuit | Empreinte |\n|---|---|---|---|\n");
const date = new Date().toISOString().slice(0, 16).replace("T", " ");
for (const { circuit, lignes } of empreintes)
  fs.appendFileSync(trace, `| ${date} | ${nom} | ${circuit} | \`${lignes.join(" ")}\` |\n`);

journal("Vos empreintes (gardez-les pour vérifier plus tard qu'elles sont bien dans les clés finales) :");
for (const { circuit, lignes } of empreintes) journal(`  ${circuit} :\n${lignes.map((l) => `    ${l}`).join("\n")}`);
journal(`
Il reste à envoyer vos clés sur GitHub :
  git add shared/zk blockchain/contracts
  git commit -m "Ajoute la contribution de ${nom} aux clés"
  git push
Puis prévenez le membre suivant.`);
process.exit(0);
