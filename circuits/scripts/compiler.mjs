// Compile un circuit de circuits/src/ avec Circom 2.2.3, dans circuits/build/<nom>/.
// On appelle Circom nous-mêmes : l'outil de test circom_tester ne gère pas les espaces dans les chemins.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const RACINE = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const BUILD = path.join(RACINE, "circuits/build");

// Circom installé dans circuits/bin/ (jamais sur GitHub), sinon celui de l'ordinateur
function circom() {
  const local = path.join(RACINE, "circuits/bin", process.platform === "win32" ? "circom.exe" : "circom");
  return fs.existsSync(local) ? local : "circom";
}

/** Compile `nom` (sans .circom) et renvoie le dossier des fichiers produits. */
export function compiler(nom, { journal = () => {} } = {}) {
  const sortie = path.join(BUILD, nom);
  fs.mkdirSync(sortie, { recursive: true });
  const source = path.join(RACINE, "circuits/src", `${nom}.circom`);
  journal(`Compilation de ${nom}.circom...`);
  const texte = execFileSync(
    circom(),
    [source, "--r1cs", "--wasm", "--sym", "-l", path.join(RACINE, "node_modules"), "-o", sortie],
    { encoding: "utf8" },
  );
  journal(texte.trim());
  return sortie;
}
