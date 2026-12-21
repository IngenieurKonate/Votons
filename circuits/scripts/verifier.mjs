// Cérémonie des clés : vérifie les clés livrées dans shared/zk, à la fin (ou à tout moment).
//
// Commande, depuis la racine du projet :  npm run circuits:verifier [vote|decrypt]
// Il faut circom (circuits/bin) et circuits/build/ppot_0080_17.ptau (voir preparer.mjs).
//
// Pour chaque circuit, le script contrôle :
//   1. que la clé de preuve vient bien de NOTRE circuit et du ptau public, et que
//      chaque contribution s'enchaîne correctement (snarkjs refait tout le calcul) ;
//   2. que vkey.json et le contrat vérificateur correspondent à cette clé ;
//   3. que le .wasm livré est celui du circuit compilé.
// Puis il affiche la liste des contributions : chaque membre y retrouve ses empreintes.
import fs from "node:fs";
import path from "node:path";
import * as snarkjs from "snarkjs";
import { compiler } from "./compiler.mjs";
import { circuitsDemandes, CONTRATS, journal, PTAU, textesDeVerification, ZK } from "./livraison.mjs";

async function verifier({ nom, contrat }) {
  const dossier = compiler(nom, { journal: () => {} });
  const zkey = path.join(ZK, `${nom}.zkey`);
  const lignes = [];
  const logger = { info: (t) => lignes.push(t), debug: () => {}, warn: (t) => lignes.push(t), error: (t) => lignes.push(t) };

  journal(`${nom} : vérification de la clé (environ une minute)...`);
  const cleValide = await snarkjs.zKey.verifyFromR1cs(path.join(dossier, `${nom}.r1cs`), PTAU, zkey, logger);
  const { json, solidity } = await textesDeVerification(zkey, contrat);
  const controles = {
    "clé de preuve (circuit, ptau, contributions)": cleValide,
    [`${nom}.vkey.json`]: fs.readFileSync(path.join(ZK, `${nom}.vkey.json`), "utf8") === json,
    [`${contrat}.sol`]: fs.readFileSync(path.join(CONTRATS, `${contrat}.sol`), "utf8") === solidity,
    [`${nom}.wasm`]: fs.readFileSync(path.join(ZK, `${nom}.wasm`)).equals(fs.readFileSync(path.join(dossier, `${nom}_js/${nom}.wasm`))),
  };
  for (const [quoi, ok] of Object.entries(controles)) journal(`  ${ok ? "OK    " : "ERREUR"} ${quoi}`);

  // Les lignes de snarkjs entre le hash du circuit et « ZKey Ok! » listent les contributions
  const debut = lignes.findIndex((t) => t.startsWith("contribution #"));
  if (debut >= 0) journal(`  Contributions :\n${lignes.slice(debut).filter((t) => !t.startsWith("---") && t !== "ZKey Ok!").map((t) => `    ${t}`).join("\n")}`);
  else journal(lignes.map((t) => `    ${t}`).join("\n"));
  journal("");
  return Object.values(controles).every(Boolean);
}

if (!fs.existsSync(PTAU)) throw new Error(`Fichier manquant : ${PTAU} (voir l'en-tête de preparer.mjs)`);
let toutBon = true;
for (const circuit of circuitsDemandes(process.argv.slice(2))) toutBon = (await verifier(circuit)) && toutBon;
journal(toutBon ? "Tout est bon : les clés peuvent être déployées." : "Problème : ne pas déployer ces clés.");
process.exit(toutBon ? 0 : 1);
