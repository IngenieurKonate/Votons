import { ETAPE } from "./etapes";

// Les 3 actions de l'admin, dans l'ordre. `nom` est celui de la fonction du contrat.
// `fait` s'écrit dans le bouton une fois l'action faite, `annonce` s'affiche juste après.
const ACTIONS = [
  {
    nom: "ouvrirInscriptions",
    titre: "Ouvrir les inscriptions",
    fait: "Inscriptions ouvertes",
    annonce: "Les inscriptions sont ouvertes",
    ouvre: true,
    etape: ETAPE.CREATION,
  },
  {
    nom: "fermerInscriptions",
    titre: "Fermer les inscriptions",
    fait: "Inscriptions fermées",
    annonce: "Les inscriptions sont fermées",
    ouvre: false,
    etape: ETAPE.INSCRIPTIONS,
  },
  {
    nom: "fermerVote",
    titre: "Fermer le vote",
    fait: "Vote fermé",
    annonce: "Le vote est fermé",
    ouvre: false,
    etape: ETAPE.VOTE,
  },
];

// Ajoute à chaque action son statut : "fait", "plusTard" ou "possible".
// `raison` explique seulement ce qui bloque une action possible (une clé qui manque).
export function actionsAdmin(election) {
  return ACTIONS.map((action) => {
    if (election.etape > action.etape) return { ...action, statut: "fait" };
    if (election.etape < action.etape) return { ...action, statut: "plusTard" };
    return { ...action, statut: "possible", raison: raisonBlocage(action, election) };
  });
}

function raisonBlocage(action, election) {
  const manquantes = election.scrutateurs.length - election.nombreCles;
  if (action.nom === "ouvrirInscriptions" && manquantes > 0) {
    return manquantes === 1
      ? "Il manque la clé d'un scrutateur"
      : `Il manque les clés de ${manquantes} scrutateurs`;
  }
  return undefined;
}
