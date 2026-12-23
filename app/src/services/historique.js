// Relit les anciens événements de la blockchain par petits morceaux, du plus récent au plus ancien.
// Un service gratuit refuse les grandes lectures, et aussi trop de lectures à la fois.
export const BLOCS_PAR_LECTURE = 1000;
const LECTURES_ENSEMBLE = 2;
const ESSAIS = 5;

const attendre = (ms) => new Promise((suite) => setTimeout(suite, ms));

// Refait une demande refusée, en attendant un peu plus longtemps à chaque essai
export async function reessayer(action, pause = 500) {
  for (let essai = 1; ; essai++) {
    try {
      return await action();
    } catch (erreur) {
      if (essai === ESSAIS) throw erreur;
      await attendre(pause * essai);
    }
  }
}

// `lireMorceau(debut, fin)` rend les événements de ces blocs. La lecture s'arrête au bloc `premier`,
// ou avant, dès que `complet(trouves)` est vrai.
export async function lireHistorique(lireMorceau, { premier, dernier, complet, pause }) {
  let trouves = [];
  let fin = dernier;
  while (fin >= premier && !complet(trouves)) {
    const morceaux = [];
    for (let i = 0; i < LECTURES_ENSEMBLE && fin >= premier; i++, fin -= BLOCS_PAR_LECTURE)
      morceaux.unshift([Math.max(premier, fin - BLOCS_PAR_LECTURE + 1), fin]);
    const lus = await Promise.all(morceaux.map(([debut, f]) => reessayer(() => lireMorceau(debut, f), pause)));
    trouves = [...lus.flat(), ...trouves];
  }
  return trouves;
}
