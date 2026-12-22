// Prépare les fichiers de preuve des deux circuits à partir de zéro, puis les livre
// aux autres parties (liste des fichiers dans livraison.mjs).
//
// Commande, depuis la racine du projet :  npm run circuits:preparer [vote|decrypt]
// Il faut circuits/build/ppot_0080_17.ptau, la base publique de la cérémonie
// « Perpetual Powers of Tau » (2^17 contraintes au plus), téléchargée sur
// https://pse-trusted-setup-ppot.s3.eu-central-1.amazonaws.com/pot28_0080/ppot_0080_17.ptau
//
// Les clés de ce script ont UNE contribution, faite sur cet ordinateur : elles servent aux essais.
// Attention : relancer ce script efface les contributions de la cérémonie.
// Pour la cérémonie : contribuer.mjs (chaque membre), puis verifier.mjs.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import * as snarkjs from "snarkjs";
import { compiler } from "./compiler.mjs";
import { circuitsDemandes, ecrireVerification, journal, logger, PTAU, ZK } from "./livraison.mjs";

async function preparer(circuit) {
  const { nom } = circuit;
  const dossier = compiler(nom, { journal });
  const r1cs = path.join(dossier, `${nom}.r1cs`);
  const zkey0 = path.join(dossier, `${nom}_0000.zkey`);
  const zkey1 = path.join(dossier, `${nom}_0001.zkey`);

  journal(`${nom} : création des clés à partir du ptau...`);
  await snarkjs.zKey.newZKey(r1cs, PTAU, zkey0, logger);

  // Le hasard de la contribution vient de l'ordinateur et n'est gardé nulle part
  journal(`${nom} : contribution...`);
  await snarkjs.zKey.contribute(zkey0, zkey1, "Votons, essais", crypto.randomBytes(64).toString("hex"), logger);

  journal(`${nom} : vérification des clés...`);
  if (!(await snarkjs.zKey.verifyFromR1cs(r1cs, PTAU, zkey1, logger))) throw new Error(`${nom} : clés invalides`);

  fs.mkdirSync(ZK, { recursive: true });
  fs.copyFileSync(path.join(dossier, `${nom}_js/${nom}.wasm`), path.join(ZK, `${nom}.wasm`));
  fs.copyFileSync(zkey1, path.join(ZK, `${nom}.zkey`));
  const vkey = await ecrireVerification(circuit);
  journal(`${nom} : livré (${vkey.nPublic} données publiques), ${circuit.contrat}.sol écrit\n`);
}

if (!fs.existsSync(PTAU)) throw new Error(`Fichier manquant : ${PTAU} (voir l'en-tête de ce script)`);
for (const circuit of circuitsDemandes(process.argv.slice(2))) {
  const debut = Date.now();
  await preparer(circuit);
  journal(`(${Math.round((Date.now() - debut) / 1000)} s)\n`);
}
// snarkjs garde des fils de calcul ouverts : on termine nous-mêmes
process.exit(0);
