// Calculs communs à toutes les parties (contrat d'interface, parties 4 et 7) : empreintes, clés,
// chiffrement et dépouillement. Utilisés par le site (app/), les tests des circuits et les tests complets.
// Poseidon et la courbe Baby Jubjub viennent de circomlibjs. Dans le navigateur, app/vite.config.js
// remplace circomlibjs par app/circomlibjs.js, qui ne charge que ces deux parties.
// Un point de la courbe est [x, y]. Une case chiffrée est [Ax, Ay, Bx, By].
import { buildBabyjub, buildPoseidon } from "circomlibjs";

// Limite des nombres donnés à un circuit
export const P = 21888242871839275222246405745257275088548364400416034343698204186575808495617n;
// Ordre de G : les clés et les nombres aléatoires du chiffrement vont de 1 à L - 1
export const L = 2736030358979909402780800718157159386076813972158567259200215660948447373041n;
export const NEUTRE = [0n, 1n]; // le « zéro » de l'addition

const MAX_CASES = 10;
const OCTETS_MAX = 31; // au-delà, le nombre pourrait dépasser P

// Préparés une seule fois, au chargement du site
const [poseidon, courbe] = await Promise.all([buildPoseidon(), buildBabyjub()]);
const { F } = courbe;

const empreinte = (...nombres) => F.toObject(poseidon(nombres.map(BigInt)));

const lirePoint = ([x, y]) => [F.toObject(x), F.toObject(y)];
const ecrirePoint = ([x, y]) => [F.e(BigInt(x)), F.e(BigInt(y))];

export const G = lirePoint(courbe.Base8);

export const additionner = (a, b) => lirePoint(courbe.addPoint(ecrirePoint(a), ecrirePoint(b)));

export const multiplier = (nombre, point) =>
  lirePoint(courbe.mulPointEscalar(ecrirePoint(point), BigInt(nombre)));

const soustraire = (a, [x, y]) => additionner(a, [(P - BigInt(x)) % P, y]);

export const memePoint = (a, b) => BigInt(a[0]) === BigInt(b[0]) && BigInt(a[1]) === BigInt(b[1]);

function nombreAleatoire(taille) {
  const octets = crypto.getRandomValues(new Uint8Array(taille));
  return octets.reduce((total, octet) => (total << 8n) | BigInt(octet), 0n);
}

// Nombre aléatoire entre 1 et L - 1. On recommence s'il est hors limites : prendre le reste
// d'une division rendrait certains nombres plus fréquents que d'autres.
function aleaCourbe() {
  for (;;) {
    const nombre = nombreAleatoire(32) >> 4n; // L tient dans 252 bits
    if (nombre > 0n && nombre < L) return nombre;
  }
}

// "ab 123456" -> AB123456 -> 0x4142313233343536 -> 4702375052605404470n
export function encoderCnie(texte) {
  const numero = texte.replace(/\s/g, "").toUpperCase();
  if (!/^[A-Z0-9]+$/.test(numero) || numero.length > OCTETS_MAX) throw new Error("CnieInvalide");
  return [...numero].reduce((total, lettre) => (total << 8n) | BigInt(lettre.charCodeAt(0)), 0n);
}

export const creerSecret = () => nombreAleatoire(OCTETS_MAX);

export const empreinteSecret = (secret) => empreinte(secret);

// `code` est l'empreinte du secret
export const calculerFeuille = (cnie, code) => empreinte(empreinte(cnie), code);

export const calculerNullifier = (secret, idElection) => empreinte(secret, idElection);

export const clePublique = (sk) => multiplier(sk, G);

export function creerCleScrutateur() {
  const sk = aleaCourbe();
  return { sk, pk: clePublique(sk) };
}

// Clé qui chiffre les votes : la somme des clés publiques des scrutateurs
export const additionnerCles = (cles) => cles.reduce(additionner, NEUTRE);

// Une case : A = r·G et B = v·G + r·PK
export const chiffrerCase = (v, r, pk) => [
  ...multiplier(r, G),
  ...additionner(multiplier(v, G), multiplier(r, pk)),
];

// Les 10 cases sont chiffrées, même celles qui ne servent pas. `choix` et `alea` servent
// à créer la preuve et ne doivent jamais quitter le navigateur.
// `alea` est seulement pour les tests et les valeurs de test : sans lui, il est tiré au hasard.
export function chiffrerBulletin(numeroCase, pk, alea = Array.from({ length: MAX_CASES }, aleaCourbe)) {
  const choix = Array.from({ length: MAX_CASES }, (_, i) => (i === numeroCase ? 1n : 0n));
  return { bulletin: choix.map((v, i) => chiffrerCase(v, alea[i], pk)), choix, alea };
}

// Part d'un scrutateur : sa clé secrète multipliée par la moitié A de chaque total
export const calculerParts = (sk, totauxChiffres) =>
  totauxChiffres.map(([ax, ay]) => multiplier(sk, [ax, ay]));

// Retire toutes les parts d'un total chiffré : il reste t·G, où t est le nombre de voix
export const retirerParts = ([, , bx, by], parts) => parts.reduce(soustraire, [bx, by]);

// Retrouve t à partir de t·G, en essayant toutes les valeurs de 0 à `maximum`
export function retrouverTotal(point, maximum) {
  let essai = NEUTRE;
  for (let t = 0; t <= maximum; t++) {
    if (memePoint(essai, point)) return t;
    essai = additionner(essai, G);
  }
  throw new Error("ResultatFaux");
}
