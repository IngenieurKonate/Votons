import { actionsAdmin } from "./administration";
import { ETAPE } from "./etapes";

// Les pages d'une élection. `chemin` est la fin de l'adresse :
// /elections/1/electeur pour les électeurs, /officiels/elections/1/agent pour les officiels
export const PUBLIC = [
  {
    chemin: "electeur",
    nom: "Je suis électeur",
    description: "S'inscrire, vérifier son inscription, puis voter.",
  },
  {
    chemin: "resultat",
    nom: "Résultat",
    description: "Voir le résultat et vérifier le comptage.",
  },
  {
    chemin: "verifier-un-recu",
    nom: "Vérifier un reçu",
    description: "Retrouver son vote sur la blockchain.",
  },
];

// Adresses qui ont ce rôle dans l'élection
export const comptesDuRole = (election, chemin) =>
  ({
    administrateur: [election.admin],
    agent: [election.agent],
    responsable: election.responsables,
    scrutateur: election.scrutateurs,
  })[chemin];

export const OFFICIELS = [
  {
    chemin: "administrateur",
    nom: "Administrateur",
    description: "Faire avancer l'élection.",
  },
  {
    chemin: "agent",
    nom: "Agent",
    description: "Inscrire les électeurs.",
  },
  {
    chemin: "responsable",
    nom: "Responsable",
    description: "Valider la liste des inscrits.",
  },
  {
    chemin: "scrutateur",
    nom: "Scrutateur",
    description: "Créer sa clé, puis ouvrir le coffre.",
  },
];

// Le contrat donne un seul rôle à chaque compte d'une élection
export const roleDuCompte = (election, compte) =>
  OFFICIELS.find(({ chemin }) => comptesDuRole(election, chemin).includes(compte));

// Ce que ce compte doit faire maintenant, ou undefined s'il n'a rien à faire
export function aFaire(election, chemin, compte, maintenant = Date.now() / 1000) {
  const { etape } = election;
  if (chemin === "administrateur") {
    if (etape === ETAPE.VOTE && maintenant < election.finVote) return undefined;
    return actionsAdmin(election).find(({ statut, raison }) => statut === "possible" && !raison)?.titre;
  }
  if (chemin === "agent" && etape === ETAPE.INSCRIPTIONS) return "Inscrire les électeurs";
  if (chemin === "responsable" && etape === ETAPE.VALIDATION && !election.valides.includes(compte))
    return "Valider la liste";
  if (chemin === "scrutateur") {
    if (etape === ETAPE.CREATION && !election.cles[compte]) return "Publier votre clé";
    if (etape === ETAPE.DEPOUILLEMENT && !election.parts[compte]) return "Ouvrir votre serrure";
    if (etape === ETAPE.DEPOUILLEMENT && election.scrutateurs.every((s) => election.parts[s]))
      return "Publier le résultat";
  }
  return undefined;
}
