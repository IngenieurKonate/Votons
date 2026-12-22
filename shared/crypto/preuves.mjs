// Entrées des deux circuits, au format de circuits/src/ (contrat d'interface, partie 5).
// Le site s'en sert pour créer les preuves, et les tests des circuits pour les vérifier.
import { calculerChemin, calculerRacine } from "./arbre.mjs";
import {
  calculerFeuille,
  calculerNullifier,
  chiffrerBulletin,
  empreinteSecret,
  encoderCnie,
} from "./calculs.mjs";

export const NB_SIGNAUX_VOTE = 46;
export const NB_SIGNAUX_DECHIFFREMENT = 42;

/**
 * Tout ce qu'il faut au circuit de vote, et le bulletin chiffré à envoyer au relayeur.
 * `feuilles` est la liste lue avec feuilles() sur le contrat. L'électeur doit y être.
 * `alea` est seulement pour les tests : sans lui, le bulletin est chiffré au hasard.
 */
export async function entreeVote({ cnie, secret, idElection, feuilles, nbCases, pk, numeroCase, alea }) {
  const nombreCnie = encoderCnie(cnie);
  const feuille = calculerFeuille(nombreCnie, empreinteSecret(secret));
  const indice = feuilles.findIndex((f) => BigInt(f) === feuille);
  if (indice < 0) throw new Error("NonInscrit");
  if (!(numeroCase >= 0 && numeroCase < nbCases)) throw new Error("ParametresInvalides");

  const chiffre = chiffrerBulletin(numeroCase, pk, alea);
  const { voisins, directions } = await calculerChemin(feuilles, indice);
  return {
    racine: await calculerRacine(feuilles),
    idElection: BigInt(idElection),
    nbCases: BigInt(nbCases),
    nullifier: calculerNullifier(secret, idElection),
    pk: pk.map(BigInt),
    bulletin: chiffre.bulletin,
    secret: BigInt(secret),
    cnie: nombreCnie,
    voisins,
    directions: directions.map(BigInt),
    choix: chiffre.choix,
    alea: chiffre.alea,
  };
}

// Les 46 données publiques, dans l'ordre où le contrat les donne au vérificateur
export const signauxVote = (e) =>
  [e.racine, e.idElection, e.nbCases, e.nullifier, ...e.pk, ...e.bulletin.flat()].map(String);

/**
 * Entrée du circuit de déchiffrement d'un scrutateur (contrat d'interface, partie 5.2).
 * `A` : la première moitié des 10 totaux chiffrés. `D` : ses 10 parts, sk·A.
 */
export const entreeDechiffrement = ({ sk, pk, A, D }) => ({
  pk: pk.map(BigInt),
  A: A.map((point) => point.map(BigInt)),
  D: D.map((point) => point.map(BigInt)),
  sk: BigInt(sk),
});

// À la création de l'élection, le scrutateur prouve qu'il connaît sa clé : A = G et D = pk partout
export const entreeCle = ({ sk, pk }, G) =>
  entreeDechiffrement({ sk, pk, A: Array(10).fill(G), D: Array(10).fill(pk) });

export const signauxDechiffrement = (e) => [...e.pk, ...e.A.flat(), ...e.D.flat()].map(String);

// Les nombres en texte, comme les attend snarkjs
export const versTexte = (objet) =>
  JSON.parse(JSON.stringify(objet, (_, v) => (typeof v === "bigint" ? v.toString() : v)));

/**
 * Preuve au format du contrat ({ a, b, c }, nombres en texte décimal), à partir du texte de
 * snarkjs.groth16.exportSolidityCallData. snarkjs y inverse déjà l'ordre des nombres de `b` :
 * ne jamais le faire à la main (contrat d'interface, partie 6.2).
 */
export function preuvePourContrat(callData) {
  const [a, b, c] = JSON.parse(`[${callData}]`);
  const decimal = (x) => (Array.isArray(x) ? x.map(decimal) : BigInt(x).toString());
  return { a: decimal(a), b: decimal(b), c: decimal(c) };
}
