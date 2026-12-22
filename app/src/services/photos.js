// Photos des candidats. Elles font partie du site, comme le logo : rien ne va sur la blockchain.
// Deux origines, retrouvées avec le nom du candidat :
// - les fichiers de src/photos/, visibles par tous : "Leïla F." -> leila-f.jpg ;
// - celles choisies dans le formulaire, gardées dans ce navigateur seulement.
const FICHIERS = import.meta.glob("../photos/*.{jpg,jpeg,png,webp}", {
  eager: true,
  query: "?url",
  import: "default",
});

const PHOTOS = Object.fromEntries(
  Object.entries(FICHIERS).map(([chemin, adresse]) => [
    chemin.split("/").pop().replace(/\.\w+$/, ""),
    adresse,
  ]),
);

const sansAccents = (texte) => texte.normalize("NFD").replace(/\p{Diacritic}/gu, "");

// "Leïla F." -> "leila-f"
export const nomPhoto = (nom) =>
  sansAccents(nom)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");

const MEMOIRE = "votons-photos";
const stockage = typeof window === "undefined" ? null : window.localStorage;
let choisies = JSON.parse(stockage?.getItem(MEMOIRE) ?? "{}");

// `photos[i]` est la photo choisie pour `candidats[i]`, si l'admin en a choisi une
export function garderPhotos(candidats, photos) {
  const nouvelles = candidats.flatMap((nom, i) => (photos[i] ? [[nomPhoto(nom), photos[i]]] : []));
  choisies = { ...choisies, ...Object.fromEntries(nouvelles) };
  try {
    stockage?.setItem(MEMOIRE, JSON.stringify(choisies));
  } catch {
    // Mémoire du navigateur pleine : les photos restent visibles jusqu'au rechargement
  }
}

export function oublierPhotos() {
  choisies = {};
  stockage?.removeItem(MEMOIRE);
}

const lire = (photos, nom) => (Object.hasOwn(photos, nom) ? photos[nom] : undefined);

// Adresse de la photo, ou undefined s'il n'y en a pas
export const trouverPhoto = (nom) => lire(choisies, nomPhoto(nom)) ?? lire(PHOTOS, nomPhoto(nom));

// "Équipe Atlas" -> "ÉA", affiché quand il n'y a pas de photo
export const initiales = (nom) =>
  (nom.match(/[\p{L}\p{N}]+/gu) ?? [])
    .slice(0, 2)
    .map((mot) => [...mot][0].toUpperCase())
    .join("");
