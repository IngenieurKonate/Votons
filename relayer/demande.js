// Vérifie la forme d'une demande POST /votes (contrat_interface.md, partie 8).
// La preuve elle-même est vérifiée par le contrat.
import { getAddress } from "ethers";

const MAX_UINT256 = 2n ** 256n;

// Erreur à renvoyer au site, avec son code HTTP
export class ErreurRelayeur extends Error {
  constructor(statut, nom) {
    super(nom);
    this.statut = statut;
  }
}

export const demandeInvalide = () => new ErreurRelayeur(400, "DemandeInvalide");

// Un nombre arrive en texte décimal : un nombre JSON perdrait des chiffres
function nombre(valeur) {
  if (typeof valeur !== "string" || !/^\d{1,78}$/.test(valeur)) throw demandeInvalide();
  const n = BigInt(valeur);
  if (n >= MAX_UINT256) throw demandeInvalide();
  return n;
}

// Lit un tableau d'une taille exacte. `lire` est appliquée à chaque élément.
function tableau(valeur, taille, lire = nombre) {
  if (!Array.isArray(valeur) || valeur.length !== taille) throw demandeInvalide();
  return valeur.map((element) => lire(element));
}

function adresse(valeur) {
  if (typeof valeur !== "string" || !valeur.startsWith("0x")) throw demandeInvalide();
  try {
    return getAddress(valeur);
  } catch {
    throw demandeInvalide();
  }
}

// Ne garde que les champs attendus, dans l'ordre reçu : la preuve n'est jamais modifiée
export function lireDemande(corps) {
  return {
    election: adresse(corps?.election),
    preuve: {
      a: tableau(corps.preuve?.a, 2),
      b: tableau(corps.preuve?.b, 2, (ligne) => tableau(ligne, 2)),
      c: tableau(corps.preuve?.c, 2),
    },
    nullifier: nombre(corps.nullifier),
    bulletin: tableau(corps.bulletin, 10, (ligne) => tableau(ligne, 4)),
  };
}
