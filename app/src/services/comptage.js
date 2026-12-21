// Refait le comptage d'une élection terminée à partir des données publiques de la blockchain,
// sans croire le résultat affiché (contrat_interface.md, partie 6.6).
import { additionner, G, memePoint, multiplier, retirerParts } from "./calculs";
import { compter } from "./textes";

const exiger = (condition, message) => {
  if (!condition) throw Object.assign(new Error("ComptageFaux"), { detail: message });
};

// Laisse le navigateur dessiner l'avancement pendant un long calcul
const souffler = () => new Promise((fin) => setTimeout(fin));

const memeCase = (a, b) => memePoint(a.slice(0, 2), b.slice(0, 2)) && memePoint(a.slice(2), b.slice(2));

// Additionne les votes sans en ouvrir un seul
async function additionnerVotes(votes, nbCases) {
  const totaux = Array.from({ length: nbCases }, () => [0n, 1n, 0n, 1n]);
  for (const [n, { bulletin }] of votes.entries()) {
    for (let i = 0; i < nbCases; i++) {
      const [total, vote] = [totaux[i], bulletin[i]];
      totaux[i] = [
        ...additionner(total.slice(0, 2), vote.slice(0, 2)),
        ...additionner(total.slice(2), vote.slice(2)),
      ];
    }
    if (n % 50 === 49) await souffler();
  }
  return totaux;
}

// Chaque étape reçoit l'élection et ce que les étapes d'avant ont trouvé. Elle lance « ComptageFaux » si rien ne va plus.
const ETAPES = [
  {
    nom: "Lecture des votes sur la blockchain",
    async faire(election, acquis, lire) {
      Object.assign(acquis, await lire(election));
    },
  },
  {
    nom: "Un seul vote par électeur",
    faire(election, { votes }) {
      exiger(
        votes.length === election.nombreVotes,
        `${compter(votes.length, "vote")} sur la blockchain, mais le contrat en annonce ${election.nombreVotes}`,
      );
      const differents = new Set(votes.map(({ nullifier }) => nullifier)).size;
      exiger(differents === votes.length, "Un même électeur apparaît deux fois");
    },
  },
  {
    nom: "Addition des votes, sans les ouvrir",
    async faire(election, acquis) {
      acquis.totaux = await additionnerVotes(acquis.votes, election.nbCases);
      exiger(
        acquis.totaux.every((total, i) => memeCase(total, election.totaux[i])),
        "Notre addition est différente du total du contrat",
      );
    },
  },
  {
    nom: "Ouverture du total",
    faire(election, { totaux, parts }) {
      exiger(parts.length === election.scrutateurs.length, "Il manque la part d'un scrutateur");
      const faux = totaux.findIndex((total, i) => {
        const point = retirerParts(total, parts.map((part) => part[i]));
        return !memePoint(point, multiplier(election.resultat[i], G));
      });
      exiger(faux < 0, `Le nombre de voix de « ${election.candidats[faux]} » est faux`);
    },
  },
];

export const ETAPES_COMPTAGE = ETAPES.map(({ nom }) => nom);

/**
 * Lance les 4 étapes. `lire(election)` donne { votes: [{ nullifier, bulletin }], parts }.
 * `avancer(n)` est appelée après chaque étape réussie : n étapes sont finies.
 * Le calcul est très rapide : `dureeMinimale`, en ms, laisse le temps de lire chaque étape.
 */
export async function verifierComptage(election, lire, avancer = () => {}, dureeMinimale = 0) {
  const acquis = {};
  for (const [i, { faire }] of ETAPES.entries()) {
    const pause = new Promise((fin) => setTimeout(fin, dureeMinimale));
    await souffler();
    let erreur;
    try {
      await faire(election, acquis, lire);
    } catch (e) {
      erreur = e;
    }
    await pause;
    if (erreur) throw erreur;
    avancer(i + 1);
  }
}
