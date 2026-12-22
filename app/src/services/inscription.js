import { calculerFeuille, empreinteSecret, encoderCnie, P } from "./calculs";

// Le code d'inscription est l'empreinte du secret, écrite en chiffres
export function lireCode(texte) {
  const code = texte.replace(/\s/g, "");
  if (!/^\d{1,78}$/.test(code) || BigInt(code) === 0n || BigInt(code) >= P)
    throw new Error("CodeInvalide");
  return BigInt(code);
}

// Le code lu dans un fichier ou un code QR. Le fichier secret est refusé avec un message clair :
// l'agent ne doit jamais l'avoir.
export function lireCodeRecu(texte) {
  if (/"(secret|sk)"\s*:/.test(texte)) throw new Error("FichierSecretAgent");
  return String(lireCode(texte));
}

// Empreinte calculée par l'agent, qui ne connaît que le code
export const feuilleAgent = (cnie, code) => calculerFeuille(encoderCnie(cnie), lireCode(code));

// Empreinte calculée par l'électeur, qui connaît son secret
export const feuilleElecteur = (cnie, secret) =>
  calculerFeuille(encoderCnie(cnie), empreinteSecret(secret));

export const estInscrit = (election, cnie, secret) =>
  election.feuilles.includes(String(feuilleElecteur(cnie, secret)));

// Les cartes inscrites depuis l'ouverture du site, par élection. La blockchain ne connaît que des
// empreintes : sans cette mémoire, une même carte passerait deux fois avec deux codes différents.
// Elle reste dans l'onglet et disparaît quand on le ferme.
const cartes = new Map();
export const cartesInscrites = (idElection) => cartes.get(idElection) ?? [];
export const noterCartes = (idElection, numeros) =>
  cartes.set(idElection, [...cartesInscrites(idElection), ...numeros]);

// Au-delà, une transaction dépasserait la limite de gaz d'Ethereum
export const PAR_TRANSACTION = 20;

// "Awa ; AB 123456 ; 2049..." : le code est à la fin, la CNIE juste avant, le reste est ignoré.
// Sans séparateur, le code se reconnaît à sa longueur.
function lireLigne(texte) {
  const colonnes = texte.split(/[;,\t]/).map((c) => c.trim()).filter(Boolean);
  if (colonnes.length >= 2) return colonnes.slice(-2);
  const [, cnie, code] = texte.trim().match(/^(.+?)\s+(\d{30,})$/) ?? [];
  if (!cnie) throw new Error("LigneIncomplete");
  return [cnie, code];
}

/**
 * Lit une liste d'électeurs, une personne par ligne. `prets` : ceux qu'on peut inscrire.
 * `problemes` : les lignes refusées, avec leur numéro et l'erreur.
 * `cartesVues` : les CNIE déjà inscrites depuis cette page (noterCartes).
 */
export function lireListe(texte, dejaInscrites = [], cartesVues = []) {
  const prets = [];
  const problemes = [];
  const feuilles = new Set(dejaInscrites.map(String));
  const numeros = new Set(cartesVues);
  for (const [i, ligne] of texte.split(/\r?\n/).entries()) {
    if (!ligne.trim() || (/cnie/i.test(ligne) && /code/i.test(ligne))) continue; // vide, ou titres
    try {
      const [cnie, code] = lireLigne(ligne);
      const feuille = feuilleAgent(cnie, code);
      if (feuilles.has(String(feuille))) throw new Error("DejaInscrit");
      // Le contrat ne peut pas voir ce doublon : deux codes différents pour la même carte
      const numero = String(encoderCnie(cnie));
      if (numeros.has(numero)) throw new Error("CnieEnDouble");
      feuilles.add(String(feuille));
      numeros.add(numero);
      prets.push({ numero, feuille });
    } catch (erreur) {
      problemes.push({ ligne: i + 1, texte: ligne, erreur: erreur.message });
    }
  }
  return { prets, problemes };
}
