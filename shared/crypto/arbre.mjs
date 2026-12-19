// Arbre de Merkle des inscrits, côté JavaScript (Karamo). Contrat d'interface, parties 4 et 7.
// Il doit donner EXACTEMENT la même racine que le contrat (blockchain/contracts/lib/ArbreMerkle.sol).
//
// Utilisé par :
//  - le site (Bachirou) : retrouver le chemin d'Awa pour fabriquer sa preuve de vote ;
//  - les tests des circuits (Michel) et des contrats (Karamo).
//
// Les deux fonctions renvoient une promesse, car Poseidon (circomlibjs) se prépare une fois au départ :
//   const racine = await calculerRacine(feuilles);
//   const { voisins, directions } = await calculerChemin(feuilles, indice);
// Les feuilles peuvent être des bigint ou des chaînes décimales ("12345"). Les résultats sont des bigint.

import { buildPoseidon } from "circomlibjs";

export const PROFONDEUR = 13;
export const CAPACITE = 2 ** PROFONDEUR; // 8 192 places

let poseidonEnPreparation = null;

// Poseidon à deux entrées, celui de circomlib. L'ordre compte : Poseidon(a, b) ≠ Poseidon(b, a).
async function preparerPoseidon() {
  poseidonEnPreparation ??= buildPoseidon();
  const poseidon = await poseidonEnPreparation;
  return (gauche, droite) => poseidon.F.toObject(poseidon([gauche, droite]));
}

// zeros[n] = empreinte d'un sous-arbre vide de niveau n : zeros[0] = 0, zeros[n + 1] = H(zeros[n], zeros[n]).
function calculerZeros(hacher) {
  const zeros = [0n];
  for (let n = 0; n < PROFONDEUR; n++) zeros.push(hacher(zeros[n], zeros[n]));
  return zeros;
}

function versNombres(feuilles) {
  if (!Array.isArray(feuilles)) throw new Error("FeuillesInvalides");
  if (feuilles.length > CAPACITE) throw new Error("ListePleine");
  return feuilles.map((feuille) => BigInt(feuille));
}

// Tous les niveaux de l'arbre, de la feuille (niveau 0) à la racine (niveau 13).
// Seule la partie remplie est calculée : à droite de la dernière feuille, on prend zeros[n].
function calculerNiveaux(hacher, feuilles) {
  const zeros = calculerZeros(hacher);
  const niveaux = [feuilles];
  for (let n = 0; n < PROFONDEUR; n++) {
    const enDessous = niveaux[n];
    const auDessus = [];
    for (let i = 0; i < enDessous.length; i += 2) {
      const droite = i + 1 < enDessous.length ? enDessous[i + 1] : zeros[n];
      auDessus.push(hacher(enDessous[i], droite));
    }
    niveaux.push(auDessus.length ? auDessus : [zeros[n + 1]]);
  }
  return { niveaux, zeros };
}

/** La racine de l'arbre qui contient ces feuilles, dans cet ordre. */
export async function calculerRacine(feuilles) {
  const hacher = await preparerPoseidon();
  const { niveaux } = calculerNiveaux(hacher, versNombres(feuilles));
  return niveaux[PROFONDEUR][0];
}

/**
 * Le chemin de la feuille numéro `indice` jusqu'à la racine : les 13 empreintes voisines, et à chaque
 * niveau 0 si le nœud est à gauche, 1 s'il est à droite (en partant de la feuille).
 */
export async function calculerChemin(feuilles, indice) {
  const liste = versNombres(feuilles);
  if (!Number.isInteger(indice) || indice < 0 || indice >= liste.length) {
    throw new Error("IndiceInvalide");
  }
  const hacher = await preparerPoseidon();
  const { niveaux, zeros } = calculerNiveaux(hacher, liste);

  const voisins = [];
  const directions = [];
  let position = indice;
  for (let n = 0; n < PROFONDEUR; n++) {
    const estADroite = position % 2 === 1;
    const placeVoisin = estADroite ? position - 1 : position + 1;
    voisins.push(placeVoisin < niveaux[n].length ? niveaux[n][placeVoisin] : zeros[n]);
    directions.push(estADroite ? 1 : 0);
    position = Math.floor(position / 2);
  }
  return { voisins, directions };
}
