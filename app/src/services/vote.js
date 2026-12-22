import { entreeVote } from "../../../shared/crypto/preuves.mjs";
import { creerPreuveVote, envoyerVote } from "./elections";
import { estInscrit } from "./inscription";

export const ETAPES_VOTE = [
  "Vote chiffré",
  "Création de la preuve",
  "Envoi du vote",
  "Vote accepté",
];

// Le chiffrement occupe le navigateur : on lui laisse d'abord le temps d'afficher l'étape
const laisserAfficher = () => new Promise((fin) => setTimeout(fin, 50));

// Vote complet. `avancer(n)` est appelée au début de l'étape n de ETAPES_VOTE.
export async function voter(election, { secret, cnie, numeroCase }, avancer) {
  // Sans inscription, la preuve serait impossible à créer : autant le dire tout de suite
  if (!estInscrit(election, cnie, secret)) throw new Error("NonInscrit");

  avancer(0);
  await laisserAfficher();
  // Le secret, la CNIE, le choix et les aléas restent ici : seuls la preuve, le nullifier
  // et le bulletin chiffré partent vers le relayeur
  const entree = await entreeVote({
    cnie,
    secret,
    idElection: election.id,
    feuilles: election.feuilles,
    nbCases: election.nbCases,
    pk: election.clePublique,
    numeroCase,
  });
  avancer(1);
  const { preuve } = await creerPreuveVote(entree);
  avancer(2);
  const reponse = await envoyerVote(election, { preuve, nullifier: entree.nullifier, bulletin: entree.bulletin });
  avancer(ETAPES_VOTE.length);
  return reponse;
}

// Raison qui empêche de voter maintenant : "avant", "apres", ou rien si le vote est ouvert
export function blocageDates(election, maintenant) {
  if (maintenant < election.debutVote) return "avant";
  if (maintenant >= election.finVote) return "apres";
  return undefined;
}
