// Outils communs aux tests des circuits : compiler un circuit et savoir s'il accepte une entrée.
import { createRequire } from "node:module";
import path from "node:path";
import { compiler as compilerCircom, RACINE } from "../scripts/compiler.mjs";

const require = createRequire(import.meta.url);
const { wasm } = require("circom_tester");

// circom_tester vérifie que Circom est installé : on lui montre celui de circuits/bin/
process.env.PATH = path.join(RACINE, "circuits/bin") + path.delimiter + process.env.PATH;

const dejaCompiles = new Map();

// Compile circuits/src/<nom>.circom une seule fois par lancement des tests
export function compiler(nomFichier) {
  const nom = path.basename(nomFichier, ".circom");
  if (!dejaCompiles.has(nom)) {
    const sortie = compilerCircom(nom);
    // Le circuit est déjà compilé : circom_tester se contente de le charger
    dejaCompiles.set(nom, wasm(path.join(RACINE, "circuits/src", `${nom}.circom`), { output: sortie, recompile: false }));
  }
  return dejaCompiles.get(nom);
}

// Vrai si toutes les règles du circuit sont respectées, faux sinon
export async function accepte(circuit, entree) {
  try {
    await circuit.checkConstraints(await circuit.calculateWitness(entree, true));
    return true;
  } catch {
    return false;
  }
}

// Copie qui garde les bigint, pour modifier une entrée sans toucher à l'originale
export const copie = (objet) => structuredClone(objet);
