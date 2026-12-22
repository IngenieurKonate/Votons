// Vérifie et convertit le formulaire de création d'une élection.
import { getAddress, isAddress } from "ethers";

export const MIN_CANDIDATS = 2;
export const MAX_CANDIDATS = 9; // le vote blanc prend la 10e case

export const SAISIE_VIDE = {
  nom: "",
  candidats: ["", ""],
  debutVote: "",
  finVote: "",
  agent: "",
  responsables: ["", "", ""],
  scrutateurs: ["", "", ""],
};

// Le champ de date donne "2026-12-21T18:30" en heure locale. Le contrat veut des secondes.
export const enSecondes = (date) => Math.floor(new Date(date).getTime() / 1000);

const normaliser = (nom) => nom.trim().replace(/\s+/g, " ").toLowerCase();

// Renvoie un message par champ en erreur, par exemple { "candidats.1": "Écrivez un nom" }.
// `admin` est l'adresse du compte connecté, `maintenant` est en secondes.
export function verifierSaisie(saisie, admin, maintenant) {
  const erreurs = {};

  if (!saisie.nom.trim()) erreurs.nom = "Écrivez le nom de l'élection";

  const nomsVus = new Set();
  saisie.candidats.forEach((candidat, i) => {
    const nom = normaliser(candidat);
    if (!nom) erreurs[`candidats.${i}`] = "Écrivez un nom";
    else if (nom === "vote blanc") erreurs[`candidats.${i}`] = "Le vote blanc est ajouté tout seul";
    else if (nomsVus.has(nom)) erreurs[`candidats.${i}`] = "Ce nom est déjà dans la liste";
    nomsVus.add(nom);
  });

  const debut = enSecondes(saisie.debutVote);
  const fin = enSecondes(saisie.finVote);
  if (Number.isNaN(debut)) erreurs.debutVote = "Choisissez une date et une heure";
  if (Number.isNaN(fin)) erreurs.finVote = "Choisissez une date et une heure";
  else if (fin <= maintenant) erreurs.finVote = "Cette date est déjà passée";
  else if (fin <= debut) erreurs.finVote = "La fin doit être après le début";

  // Un compte = un seul rôle, l'admin compris
  const comptesVus = new Set([getAddress(admin)]);
  const officiels = [
    ["agent", saisie.agent],
    ...saisie.responsables.map((adresse, i) => [`responsables.${i}`, adresse]),
    ...saisie.scrutateurs.map((adresse, i) => [`scrutateurs.${i}`, adresse]),
  ];
  for (const [champ, texte] of officiels) {
    const adresse = texte.trim();
    if (!adresse) erreurs[champ] = "Collez une adresse";
    else if (!adresse.startsWith("0x") || !isAddress(adresse) || /^0x0+$/.test(adresse))
      erreurs[champ] = "Cette adresse n'est pas valide";
    else if (comptesVus.has(getAddress(adresse)))
      erreurs[champ] = "Cette adresse a déjà un autre rôle";
    else comptesVus.add(getAddress(adresse));
  }

  return erreurs;
}

const ROLES = [
  ["agent", /^agent/i],
  ["responsables", /^responsable/i],
  ["scrutateurs", /^scrutateur/i],
];

// Lit le fichier des officiels : une ligne par personne, « Responsable ; 0x... ».
// Renvoie { agent, responsables, scrutateurs }. Les adresses elles-mêmes sont contrôlées par verifierSaisie.
export function lireOfficiels(texte) {
  // 64 caractères hexadécimaux : une clé privée. Elle ne doit même pas s'afficher
  if (/[0-9a-f]{64}/i.test(texte)) throw new Error("ClePriveeDansFichier");

  const lus = { agent: [], responsables: [], scrutateurs: [] };
  for (const ligne of texte.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const morceaux = ligne.split(/[;,:=\t]/).map((m) => m.trim()).filter(Boolean);
    const role = ROLES.find(([, mot]) => mot.test(morceaux[0] ?? ""))?.[0];
    if (role && morceaux.length > 1) lus[role].push(morceaux.at(-1)); // les autres lignes sont des notes
  }

  const { agent, responsables, scrutateurs } = lus;
  if (agent.length !== 1 || responsables.length !== 3 || ![1, 3].includes(scrutateurs.length))
    throw new Error("OfficielsIncomplets");
  return { agent: agent[0], responsables, scrutateurs };
}

// Saisie correcte -> structure `Parametres` du contrat (contrat_interface.md, partie 6.2)
export function versParametres(saisie) {
  const adresse = (texte) => getAddress(texte.trim());
  return {
    nom: saisie.nom.trim(),
    candidats: saisie.candidats.map((nom) => nom.trim()),
    agent: adresse(saisie.agent),
    responsables: saisie.responsables.map(adresse),
    scrutateurs: saisie.scrutateurs.map(adresse),
    debutVote: enSecondes(saisie.debutVote),
    finVote: enSecondes(saisie.finVote),
  };
}
