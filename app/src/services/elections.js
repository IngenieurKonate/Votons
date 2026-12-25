// Seul point d'accès aux élections pour les pages.
// Par défaut, les vrais contrats du réseau choisi dans app/.env (VITE_RESEAU).
// Le contrat fictif sert aux tests, ou quand app/.env contient VITE_DONNEES=fictives.
import { useEffect, useRef, useState } from "react";
import { calculerParts } from "./calculs";
import * as fictif from "./contratFictif";
import * as reel from "./contratReel";
import { creerSuivi, etatSuivant } from "./lecture";
import { prouverCle, prouverParts, prouverVote } from "./preuves";
import { LOCAL, RESEAU_VOULU } from "./reseaux";

export const DONNEES_FICTIVES = import.meta.env.VITE_DONNEES === "fictives" || !reel.FACTORY;
const source = DONNEES_FICTIVES ? fictif : reel;

// Boutons « Remplir avec Awa », « exemple de Tétouan »... : jamais sur Sepolia
export const AIDES_ESSAI = DONNEES_FICTIVES || RESEAU_VOULU === LOCAL;

// Compte qui crée les élections en mode « Compte d'essai », et comptes de l'exemple de Tétouan
export const COMPTE_FICTIF = DONNEES_FICTIVES ? fictif.COMPTE_FICTIF : reel.COMPTES_LOCAUX[0];
export const COMPTES_EXEMPLE = DONNEES_FICTIVES ? null : reel.COMPTES_LOCAUX.slice(1);

// Les 8 comptes MetaMask de l'équipe (app/.env, VITE_COMPTES_DEMO), dans l'ordre d'OFFICIELS :
// admin, agent, 3 responsables, 3 scrutateurs. Vide s'ils ne sont pas donnés.
const demo = (import.meta.env.VITE_COMPTES_DEMO ?? "").split(",").map((a) => a.trim()).filter(Boolean);
export const COMPTES_DEMO = demo.length === 8 ? demo : null;

// Un compte d'essai ne peut signer que s'il est un compte de test de Hardhat. Une élection dont les
// rôles sont des comptes MetaMask (la démo) se pilote avec MetaMask.
const LOCAUX = new Set((reel.COMPTES_LOCAUX ?? []).map((a) => a.toLowerCase()));
export const peutSignerEnEssai = (adresse) => DONNEES_FICTIVES || LOCAUX.has(String(adresse).toLowerCase());

const { ecouter } = source;
export const {
  lireElection,
  listerElections,
  creerElection,
  ouvrirInscriptions,
  inscrire,
  inscrirePlusieurs,
  fermerInscriptions,
  validerListe,
  fermerVote,
  publierResultat,
  totauxDechiffres,
} = source;
export const recommencer = fictif.recommencer;

// Seulement avec les vrais contrats : le fictif ne garde pas les votes un par un
export const { lireVotesEtParts, chercherVote, lireBlocsInscription, lireDateBloc } = reel;

// `cle` : { sk, pk }. Le vrai contrat demande la preuve que le scrutateur connaît sk.
export async function publierCle(id, cle) {
  if (DONNEES_FICTIVES) return fictif.publierCle(id, cle.pk);
  const { preuve } = await prouverCle(cle);
  return reel.publierCle(id, cle.pk, preuve);
}

// `cle` : { sk, pk }. Calcule les 10 parts, avec leur preuve pour le vrai contrat.
export async function deposerPart(election, cle) {
  if (DONNEES_FICTIVES) return fictif.deposerPart(election.id, calculerParts(cle.sk, election.totaux));
  const { parts, preuve } = await prouverParts(cle, election.totaux);
  return reel.deposerPart(election.id, parts, preuve);
}

// Le fictif ne vérifie pas de preuve : on imite seulement le temps de calcul
export const creerPreuveVote = (entree) =>
  DONNEES_FICTIVES ? new Promise((fin) => setTimeout(() => fin({ preuve: null }), 1500)) : prouverVote(entree);

export const envoyerVote = (election, vote) =>
  DONNEES_FICTIVES ? fictif.envoyerVote(election.id, vote) : reel.envoyerVote(election, vote);

// Le relayeur en ligne s'endort (contratReel.js). En local, il tourne déjà.
if (!DONNEES_FICTIVES && RESEAU_VOULU !== LOCAL && typeof window !== "undefined") reel.garderRelayeurEveille();

// Lance une lecture et suit son état : { donnees, erreur, reessayer }. `donnees` et `erreur` sont vides
// pendant l'attente. `suivre` : relire tant que la page est ouverte, pour voir les actions des autres.
function useLecture(lire, cle, suivre = true) {
  const [etat, setEtat] = useState({ cle });
  const suivi = useRef(null);

  useEffect(() => {
    suivi.current = creerSuivi(lire, (lu) => setEtat((avant) => etatSuivant(avant, cle, lu)));
    return suivi.current.arreter;
    // `cle` suffit à savoir s'il faut une autre lecture
  }, [cle]);

  useEffect(() => {
    const { demander } = suivi.current;
    demander({ minuterie: true });
    return suivre ? ecouter(demander) : undefined;
  }, [cle, suivre]);

  function reessayer() {
    setEtat({ cle });
    suivi.current.demander();
  }

  // Pendant un changement d'élection, on n'affiche pas l'ancienne
  return etat.cle === cle ? { ...etat, reessayer } : { reessayer };
}

export const useElections = (suivre) => useLecture(listerElections, "toutes", suivre);
export const useElection = (id) => useLecture(() => lireElection(id), id);
