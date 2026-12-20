import { calculerNullifier, chiffrerBulletin } from "./calculs";
import { envoyerVote } from "./elections";
import { estInscrit } from "./inscription";

export const ETAPES_VOTE = [
  "Vote chiffré",
  "Création de la preuve",
  "Envoi du vote",
  "Vote accepté",
];

// Provisoire : remplacé par la vraie preuve, créée avec snarkjs
const creerPreuve = () => new Promise((fin) => setTimeout(fin, 1500));

// Le chiffrement occupe le navigateur : on lui laisse d'abord le temps d'afficher l'étape
const laisserAfficher = () => new Promise((fin) => setTimeout(fin, 50));

// Vote complet. `avancer(n)` est appelée au début de l'étape n de ETAPES_VOTE.
export async function voter(election, { secret, cnie, numeroCase }, avancer) {
  // Sans inscription, la preuve serait impossible à créer : autant le dire tout de suite
  if (!estInscrit(election, cnie, secret)) throw new Error("NonInscrit");

  avancer(0);
  await laisserAfficher();
  // Plus tard, la preuve aura aussi besoin de `choix` et `alea`, qui restent ici
  const { bulletin } = chiffrerBulletin(numeroCase, election.clePublique);
  const nullifier = calculerNullifier(secret, election.id);
  avancer(1);
  await creerPreuve();
  avancer(2);
  const reponse = await envoyerVote(election.id, { nullifier, bulletin });
  avancer(ETAPES_VOTE.length);
  return reponse;
}

// Raison qui empêche de voter maintenant : "avant", "apres", ou rien si le vote est ouvert
export function blocageDates(election, maintenant) {
  if (maintenant < election.debutVote) return "avant";
  if (maintenant >= election.finVote) return "apres";
  return undefined;
}
