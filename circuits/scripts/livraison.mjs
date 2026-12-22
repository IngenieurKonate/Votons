// Outils communs aux scripts de préparation, de contribution et de vérification des clés.
// Une livraison = les fichiers du contrat d'interface, partie 5.3 :
//   shared/zk/<nom>.wasm, <nom>.zkey, <nom>.vkey.json
//   blockchain/contracts/VoteVerifier.sol et DecryptVerifier.sol
import fs from "node:fs";
import path from "node:path";
import * as snarkjs from "snarkjs";
import { BUILD, RACINE } from "./compiler.mjs";

export const PTAU = path.join(BUILD, "ppot_0080_17.ptau");
export const ZK = path.join(RACINE, "shared/zk");
export const CONTRATS = path.join(RACINE, "blockchain/contracts");
export const CIRCUITS = [
  { nom: "vote", contrat: "VoteVerifier" },
  { nom: "decrypt", contrat: "DecryptVerifier" },
];

export const journal = (texte) => console.log(texte);
export const logger = { info: () => {}, debug: () => {}, warn: journal, error: journal };

// Les circuits demandés sur la ligne de commande, ou les deux
export const circuitsDemandes = (demandes) =>
  CIRCUITS.filter(({ nom }) => !demandes.length || demandes.includes(nom));

// La clé de vérification et le contrat vérificateur, tirés de la clé de preuve
export async function textesDeVerification(zkey, contrat) {
  const vkey = await snarkjs.zKey.exportVerificationKey(zkey);
  const modele = fs.readFileSync(path.join(RACINE, "node_modules/snarkjs/templates/verifier_groth16.sol.ejs"), "utf8");
  const solidity = (await snarkjs.zKey.exportSolidityVerifier(zkey, { groth16: modele }))
    .replace("contract Groth16Verifier", `contract ${contrat}`); // le nom attendu par le contrat d'interface
  return { vkey, json: JSON.stringify(vkey, null, 1) + "\n", solidity };
}

// Réécrit vkey.json et le contrat vérificateur pour qu'ils suivent la clé de preuve livrée
export async function ecrireVerification({ nom, contrat }) {
  const { vkey, json, solidity } = await textesDeVerification(path.join(ZK, `${nom}.zkey`), contrat);
  fs.writeFileSync(path.join(ZK, `${nom}.vkey.json`), json);
  fs.writeFileSync(path.join(CONTRATS, `${contrat}.sol`), solidity);
  return vkey;
}

// Même présentation que snarkjs : 4 lignes de 4 groupes de 8 chiffres hexadécimaux
export function formaterEmpreinte(octets) {
  const hex = Buffer.from(octets).toString("hex");
  const lignes = [];
  for (let i = 0; i < 4; i++) lignes.push(hex.slice(i * 32, i * 32 + 32).match(/.{8}/g).join(" "));
  return lignes;
}
