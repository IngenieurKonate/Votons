import { describe, expect, test } from "vitest";
import { BLOCS_PAR_LECTURE, lireHistorique } from "../src/services/historique";

// Une fausse blockchain : un événement par numéro de bloc de la liste. `lectures` note ce qui est demandé.
function chaine(blocs) {
  const lectures = [];
  const lire = async (debut, fin) => {
    lectures.push([debut, fin]);
    return blocs.filter((b) => b >= debut && b <= fin);
  };
  return { lire, lectures };
}
const jamais = () => false;

describe("lecture de l'historique", () => {
  test("lit chaque bloc une seule fois, et rend les événements dans l'ordre", async () => {
    const blocs = [100, 101, 1099, 1100, 2500, 3456];
    const { lire, lectures } = chaine(blocs);
    expect(await lireHistorique(lire, { premier: 100, dernier: 3456, complet: jamais })).toEqual(blocs);
    const triees = lectures.toSorted((a, b) => a[0] - b[0]);
    expect(triees[0][0]).toBe(100);
    expect(triees.at(-1)[1]).toBe(3456);
    triees.slice(1).forEach(([debut], i) => expect(debut).toBe(triees[i][1] + 1));
    triees.forEach(([debut, fin]) => expect(fin - debut + 1).toBeLessThanOrEqual(BLOCS_PAR_LECTURE));
  });

  test("s'arrête dès que tout est trouvé, sans remonter jusqu'au début", async () => {
    const { lire, lectures } = chaine([99_000, 99_500]);
    const trouves = await lireHistorique(lire, { premier: 1, dernier: 100_000, complet: (t) => t.length >= 2 });
    expect(trouves).toEqual([99_000, 99_500]);
    expect(lectures).toHaveLength(2);
  });

  test("jamais plus de 2 lectures à la fois", async () => {
    let enCours = 0;
    let maximum = 0;
    await lireHistorique(
      async () => {
        maximum = Math.max(maximum, ++enCours);
        await new Promise((suite) => setTimeout(suite, 1));
        enCours--;
        return [];
      },
      { premier: 1, dernier: 9000, complet: jamais },
    );
    expect(maximum).toBe(2);
  });

  test("un refus du service est réessayé, sans perdre ni doubler un événement", async () => {
    const { lire } = chaine([5, 1500]);
    const refuses = new Set();
    const capricieux = async (debut, fin) => {
      if (!refuses.has(debut)) {
        refuses.add(debut);
        throw new Error("rate limit exceeded");
      }
      return lire(debut, fin);
    };
    expect(await lireHistorique(capricieux, { premier: 1, dernier: 2000, complet: jamais, pause: 1 })).toEqual([5, 1500]);
  });

  test("un service en panne donne une erreur, jamais une liste incomplète", async () => {
    const panne = async (debut) => {
      if (debut === 1) throw new Error("panne");
      return [debut];
    };
    await expect(lireHistorique(panne, { premier: 1, dernier: 2000, complet: jamais, pause: 1 })).rejects.toThrow("panne");
  });
});
