import { retrouverTotal } from "./calculs";

const POURCENT = new Intl.NumberFormat("fr-FR", { style: "percent", maximumFractionDigits: 1 });

// Voix de chaque case utilisée, à partir des totaux déchiffrés du contrat
export const compterVoix = ({ nbCases, nombreVotes }, points) =>
  points.slice(0, nbCases).map((point) => retrouverTotal(point, nombreVotes));

// Prépare l'affichage du résultat : les lignes de la plus grande à la plus petite,
// et les candidats en tête. Plusieurs noms en tête veulent dire égalité.
export function preparerResultat({ candidats, resultat }) {
  const total = resultat.reduce((a, b) => a + b, 0);
  const lignes = candidats
    .map((nom, i) => {
      const part = total === 0 ? 0 : resultat[i] / total;
      return { nom, voix: resultat[i], part, pourcentage: POURCENT.format(part) };
    })
    .sort((a, b) => b.voix - a.voix);

  // Le vote blanc est la dernière case : il compte dans le total, mais ne peut pas gagner
  const voixCandidats = resultat.slice(0, -1);
  const maximum = Math.max(...voixCandidats);
  const enTete = maximum === 0 ? [] : candidats.filter((_, i) => voixCandidats[i] === maximum);

  return { total, lignes, enTete };
}
