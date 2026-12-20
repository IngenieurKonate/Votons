// Prépare les fichiers de preuve des deux circuits, puis les livre aux autres parties
// (contrat d'interface, partie 5.3) :
//   shared/zk/vote.wasm, vote.zkey, vote.vkey.json (et pareil pour decrypt)
//   blockchain/contracts/VoteVerifier.sol et DecryptVerifier.sol
//
// Commande, depuis la racine du projet :  npm run circuits:preparer
// Il faut circuits/build/ppot_0080_17.ptau, la base publique de la cérémonie
// « Perpetual Powers of Tau » (2^17 contraintes au plus), téléchargée sur
// https://pse-trusted-setup-ppot.s3.eu-central-1.amazonaws.com/pot28_0080/ppot_0080_17.ptau
//
// Les clés de ce script ont UNE contribution, faite sur cet ordinateur : elles servent aux essais.
// Pour la version finale, chaque membre devra ajouter la sienne (script encore à écrire), puis on refera la livraison.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import * as snarkjs from "snarkjs";
import { BUILD, compiler, RACINE } from "./compiler.mjs";

const PTAU = path.join(BUILD, "ppot_0080_17.ptau");
const ZK = path.join(RACINE, "shared/zk");
const CONTRATS = path.join(RACINE, "blockchain/contracts");
const CIRCUITS = [
  { nom: "vote", contrat: "VoteVerifier" },
  { nom: "decrypt", contrat: "DecryptVerifier" },
];

const journal = (texte) => console.log(texte);
const logger = { info: () => {}, debug: () => {}, warn: journal, error: journal };

async function preparer({ nom, contrat }) {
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

  const vkey = await snarkjs.zKey.exportVerificationKey(zkey1);
  const modele = fs.readFileSync(path.join(RACINE, "node_modules/snarkjs/templates/verifier_groth16.sol.ejs"), "utf8");
  const solidity = (await snarkjs.zKey.exportSolidityVerifier(zkey1, { groth16: modele }))
    .replace("contract Groth16Verifier", `contract ${contrat}`); // le nom attendu par le contrat d'interface

  fs.mkdirSync(ZK, { recursive: true });
  fs.copyFileSync(path.join(dossier, `${nom}_js/${nom}.wasm`), path.join(ZK, `${nom}.wasm`));
  fs.copyFileSync(zkey1, path.join(ZK, `${nom}.zkey`));
  fs.writeFileSync(path.join(ZK, `${nom}.vkey.json`), JSON.stringify(vkey, null, 1) + "\n");
  fs.writeFileSync(path.join(CONTRATS, `${contrat}.sol`), solidity);
  journal(`${nom} : livré (${vkey.nPublic} données publiques), ${contrat}.sol écrit\n`);
}

if (!fs.existsSync(PTAU)) throw new Error(`Fichier manquant : ${PTAU} (voir l'en-tête de ce script)`);
const demandes = process.argv.slice(2);
for (const circuit of CIRCUITS)
  if (!demandes.length || demandes.includes(circuit.nom)) {
    const debut = Date.now();
    await preparer(circuit);
    journal(`(${Math.round((Date.now() - debut) / 1000)} s)\n`);
  }
// snarkjs garde des fils de calcul ouverts : on termine nous-mêmes
process.exit(0);
