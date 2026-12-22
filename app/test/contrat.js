// Lit les tableaux de Docs/contrat_interface.md, pour comparer l'app au document du groupe.
import { readFileSync } from "node:fs";

const TEXTE = readFileSync(
  new URL("../../Docs/contrat_interface.md", import.meta.url),
  "utf8",
).replaceAll("\r\n", "\n");

// Renvoie les lignes du tableau placé sous un titre, sans l'en-tête ni les accents graves.
export function tableau(titre) {
  const debut = TEXTE.indexOf(`${titre}\n`);
  if (debut === -1) throw new Error(`Titre absent du contrat d'interface : ${titre}`);
  const [, ...suite] = TEXTE.slice(debut).split("\n");
  const fin = suite.findIndex((ligne) => ligne.startsWith("#"));
  return (fin === -1 ? suite : suite.slice(0, fin))
    .filter((ligne) => ligne.startsWith("|"))
    .slice(2)
    .map((ligne) =>
      ligne
        .split("|")
        .slice(1, -1)
        .map((cellule) => cellule.trim().replaceAll("`", "")),
    );
}
