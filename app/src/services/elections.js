// Seul point d'accès aux élections pour les pages.
// Aujourd'hui : contrat fictif. Plus tard : vrais contrats, sans changer les pages.
import { useEffect, useState, useSyncExternalStore } from "react";
import { ecouter, lireElection, listerElections } from "./contratFictif";

export {
  COMPTE_FICTIF,
  creerElection,
  deposerPart,
  envoyerVote,
  fermerInscriptions,
  fermerVote,
  inscrire,
  lireElection,
  listerElections,
  ouvrirInscriptions,
  publierCle,
  publierResultat,
  recommencer,
  totauxDechiffres,
  validerListe,
} from "./contratFictif";

export const DONNEES_FICTIVES = true;

// Augmente à chaque changement, pour relire les données affichées
let version = 0;
ecouter(() => version++);

// Lance une lecture et suit son état : { donnees, erreur }, tous deux vides pendant l'attente.
function useLecture(lire, cle) {
  const [etat, setEtat] = useState({ cle });
  const versionLue = useSyncExternalStore(ecouter, () => version);

  useEffect(() => {
    let actif = true;
    lire().then(
      (donnees) => actif && setEtat({ cle, donnees }),
      (erreur) => actif && setEtat({ cle, erreur: erreur.message }),
    );
    return () => {
      actif = false;
    };
    // `cle` et `versionLue` suffisent à savoir s'il faut relire
  }, [cle, versionLue]);

  // Pendant un changement d'élection, on n'affiche pas l'ancienne
  return etat.cle === cle ? etat : {};
}

export const useElections = () => useLecture(listerElections, "toutes");
export const useElection = (id) => useLecture(() => lireElection(id), id);
