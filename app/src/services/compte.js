// Compte qui signe les actions. Deux modes :
// - "essai" : un compte choisi dans une liste, pour tester vite ;
// - "metamask" : le compte ouvert dans l'extension du navigateur.
import { getAddress } from "ethers";
import { useSyncExternalStore } from "react";
import {
  changerReseau,
  choisirComptes,
  demanderComptes,
  lireComptes,
  lireReseau,
  trouverMetaMask,
} from "./metamask";
import { RESEAU_VOULU } from "./reseaux";

const ESSAI = { mode: "essai", compte: null, reseau: null };
const MEMOIRE = "votons-mode-compte";
const stockage = typeof window === "undefined" ? null : window.sessionStorage;

let session = ESSAI;
let fournisseur = null;
const abonnes = new Set();

function changer(suivante) {
  session = suivante;
  abonnes.forEach((prevenir) => prevenir());
}

function ecouter(prevenir) {
  abonnes.add(prevenir);
  return () => abonnes.delete(prevenir);
}

export const lireSession = () => session;
export const compteActif = () => session.compte;
export const useSession = () => useSyncExternalStore(ecouter, lireSession);
export const useCompte = () => useSession().compte;

// Pour signer avec MetaMask (contratReel.js)
export const fournisseurMetaMask = () => fournisseur;

// ---------- Mode essai ----------

export const utiliserCompte = (compte) => changer({ ...ESSAI, compte });

export function revenirEssai() {
  stockage?.removeItem(MEMOIRE);
  changer(ESSAI);
}

// ---------- Mode MetaMask ----------

// MetaMask écrit les adresses en minuscules : on les met sous la même forme que les nôtres
const premier = (comptes) => (comptes.length > 0 ? getAddress(comptes[0]) : null);

async function preparer() {
  if (fournisseur) return;
  fournisseur = await trouverMetaMask();
  // L'utilisateur change de compte ou de réseau dans l'extension : le site suit
  fournisseur.on("accountsChanged", (comptes) => {
    if (session.mode === "metamask") changer({ ...session, compte: premier(comptes) });
  });
  fournisseur.on("chainChanged", (reseau) => {
    if (session.mode === "metamask") changer({ ...session, reseau: Number(reseau) });
  });
}

// `lire` est la façon d'obtenir les comptes : avec ou sans ouvrir MetaMask
async function ouvrirSession(lire) {
  await preparer();
  const compte = premier(await lire(fournisseur));
  const reseau = await lireReseau(fournisseur);
  stockage?.setItem(MEMOIRE, "metamask");
  changer({ mode: "metamask", compte, reseau });
}

export const connecterMetaMask = () => ouvrirSession(demanderComptes);
export const changerCompte = () => ouvrirSession(choisirComptes);

export async function passerSurReseauVoulu() {
  await changerReseau(fournisseur, RESEAU_VOULU);
  changer({ ...session, reseau: await lireReseau(fournisseur) });
}

// Après un rechargement de la page, on reprend la connexion sans rien demander
export async function reprendre() {
  if (stockage?.getItem(MEMOIRE) !== "metamask") return;
  changer({ mode: "metamask", compte: null, reseau: null, enReprise: true });
  try {
    await ouvrirSession(lireComptes);
  } catch {
    revenirEssai();
  }
}
