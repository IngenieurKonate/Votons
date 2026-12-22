// Imite les contrats et le relayeur, avec les mêmes règles et les mêmes erreurs
// (contrat_interface.md, parties 6.4 et 8). Les élections restent dans l'onglet du navigateur,
// même après un rechargement. `recommencer` remet celles de départ.
import { additionner, memePoint, multiplier, G, P, retirerParts } from "./calculs";
import { compteActif } from "./compte";
import { completer, creerDonnees, creerElectionsFictives } from "./donneesFictives";
import { ETAPE } from "./etapes";

const MAX_ELECTEURS = 8192;
const SEUIL_RESPONSABLES = 2;
const MEMOIRE = "votons-elections-fictives-2"; // à changer si la forme des données change
const stockage = typeof window === "undefined" ? null : window.sessionStorage;

// Compte qui crée les élections en mode essai
export const COMPTE_FICTIF = "0x00000000000000000000000000000000000AD314";

let elections = JSON.parse(stockage?.getItem(MEMOIRE) ?? "null") ?? creerElectionsFictives();
const abonnes = new Set();

const attente = () => new Promise((fin) => setTimeout(fin, 900));
const transaction = () =>
  "0x" + Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join("");

function enregistrer(suivantes) {
  elections = suivantes;
  stockage?.setItem(MEMOIRE, JSON.stringify(elections));
  abonnes.forEach((prevenir) => prevenir());
  return transaction();
}

// `prevenir` est appelée à chaque changement. Renvoie la fonction pour se désabonner.
export function ecouter(prevenir) {
  abonnes.add(prevenir);
  return () => abonnes.delete(prevenir);
}

export const recommencer = () => enregistrer(creerElectionsFictives());

export async function listerElections() {
  return elections;
}

export async function lireElection(id) {
  const election = elections.find((e) => String(e.id) === String(id));
  if (!election) throw new Error("ElectionInconnue");
  return election;
}

export async function creerElection(parametres) {
  await attente();
  const id = elections.length + 1;
  const election = { ...creerDonnees(id, parametres), admin: compteActif() ?? COMPTE_FICTIF };
  return { id, transaction: enregistrer([...elections, election]) };
}

const exiger = (condition, erreur) => {
  if (!condition) throw new Error(erreur);
};

// Une transaction : vérifie l'étape et le rôle, puis enregistre ce que renvoie `changer`.
// `autorises` donne les adresses qui ont le droit d'agir. Sans elle, tout le monde peut.
async function agir(id, etape, autorises, changer) {
  await attente();
  const election = await lireElection(id);
  if (autorises) exiger(autorises(election).includes(compteActif()), "NonAutorise");
  exiger(election.etape === etape, "MauvaiseEtape");
  const suivante = completer({ ...election, ...changer(election, compteActif()) });
  return { transaction: enregistrer(elections.map((e) => (e === election ? suivante : e))) };
}

const admin = (e) => [e.admin];
const agent = (e) => [e.agent];
const responsables = (e) => e.responsables;
const scrutateurs = (e) => e.scrutateurs;

export const publierCle = (id, pk) =>
  agir(id, ETAPE.CREATION, scrutateurs, (e, compte) => {
    exiger(!e.cles[compte], "DejaFait");
    return { cles: { ...e.cles, [compte]: pk.map(String) } };
  });

export const ouvrirInscriptions = (id) =>
  agir(id, ETAPE.CREATION, admin, (e) => {
    exiger(e.nombreCles === e.scrutateurs.length, "ClesManquantes");
    return { etape: ETAPE.INSCRIPTIONS };
  });

// Tout ou rien, comme le contrat : un seul refus annule la liste
export const inscrirePlusieurs = (id, nouvelles) =>
  agir(id, ETAPE.INSCRIPTIONS, agent, (e) => {
    exiger(nouvelles.length > 0, "ParametresInvalides");
    const feuilles = [...e.feuilles];
    for (const feuille of nouvelles) {
      exiger(feuille > 0n && feuille < P, "ParametresInvalides");
      exiger(!feuilles.includes(String(feuille)), "DejaInscrit");
      exiger(feuilles.length < MAX_ELECTEURS, "ListePleine");
      feuilles.push(String(feuille));
    }
    return { feuilles };
  });

export const inscrire = (id, feuille) => inscrirePlusieurs(id, [feuille]);

export const fermerInscriptions = (id) =>
  agir(id, ETAPE.INSCRIPTIONS, admin, () => ({ etape: ETAPE.VALIDATION }));

export const validerListe = (id) =>
  agir(id, ETAPE.VALIDATION, responsables, (e, compte) => {
    exiger(!e.valides.includes(compte), "DejaFait");
    const valides = [...e.valides, compte];
    return { valides, etape: valides.length >= SEUIL_RESPONSABLES ? ETAPE.VOTE : e.etape };
  });

const ajouterCase = ([ax, ay, bx, by], [cx, cy, dx, dy]) =>
  [...additionner([ax, ay], [cx, cy]), ...additionner([bx, by], [dx, dy])].map(String);

// Le relayeur transmet le vote : le contrat ne vérifie donc pas le compte
export const envoyerVote = (id, { nullifier, bulletin }) =>
  agir(id, ETAPE.VOTE, null, (e) => {
    const maintenant = Date.now() / 1000;
    exiger(maintenant >= e.debutVote && maintenant < e.finVote, "VoteFerme");
    exiger(!e.nullifiers.includes(String(nullifier)), "DoubleVote");
    return {
      nullifiers: [...e.nullifiers, String(nullifier)],
      nombreVotes: e.nombreVotes + 1,
      // Addition des votes sans les ouvrir, dans les cases utilisées
      totaux: e.totaux.map((total, i) => (i < e.nbCases ? ajouterCase(total, bulletin[i]) : total)),
    };
  });

export const fermerVote = (id) =>
  agir(id, ETAPE.VOTE, null, (e, compte) => {
    exiger(compte === e.admin || Date.now() / 1000 >= e.finVote, "VoteEncoreOuvert");
    return { etape: ETAPE.DEPOUILLEMENT };
  });

export const deposerPart = (id, parts) =>
  agir(id, ETAPE.DEPOUILLEMENT, scrutateurs, (e, compte) => {
    exiger(!e.parts[compte], "DejaFait");
    return { parts: { ...e.parts, [compte]: parts.map((point) => point.map(String)) } };
  });

// Les points t·G, où t est le nombre de voix : lisibles quand toutes les parts sont envoyées
function dechiffrerTotaux(e) {
  const parts = Object.values(e.parts);
  exiger(parts.length === e.scrutateurs.length, "PartsManquantes");
  return e.totaux.map((total, i) => retirerParts(total, parts.map((part) => part[i])));
}

export const totauxDechiffres = async (id) => dechiffrerTotaux(await lireElection(id));

export const publierResultat = (id, voix) =>
  agir(id, ETAPE.DEPOUILLEMENT, null, (e) => {
    const points = dechiffrerTotaux(e);
    exiger(voix.length === e.nbCases, "ResultatFaux");
    exiger(voix.reduce((a, b) => a + b, 0) === e.nombreVotes, "ResultatFaux");
    exiger(voix.every((v, i) => memePoint(multiplier(v, G), points[i])), "ResultatFaux");
    return { resultat: voix, etape: ETAPE.RESULTAT };
  });
