import { describe, expect, test } from "vitest";
import { preparerResultat } from "../src/services/resultat";
import { abreger, abregerAdresse, compter } from "../src/services/textes";

const CANDIDATS = ["Yassine A.", "Salma T.", "Omar B.", "Vote blanc"];
const preparer = (...resultat) => preparerResultat({ candidats: CANDIDATS, resultat });
// Intl met une espace insécable avant %
const pourcentages = (r) => r.lignes.map((l) => l.pourcentage.replace(/\s/g, " "));

describe("preparerResultat", () => {
  test("trie du plus grand au plus petit et calcule les pourcentages", () => {
    const r = preparer(6, 9, 4, 1);
    expect(r.total).toBe(20);
    expect(r.lignes.map((l) => [l.nom, l.voix])).toEqual([
      ["Salma T.", 9],
      ["Yassine A.", 6],
      ["Omar B.", 4],
      ["Vote blanc", 1],
    ]);
    expect(pourcentages(r)).toEqual(["45 %", "30 %", "20 %", "5 %"]);
    expect(r.enTete).toEqual(["Salma T."]);
  });

  test("garde un chiffre après la virgule", () => {
    expect(pourcentages(preparer(2, 1, 0, 0)).slice(0, 2)).toEqual(["66,7 %", "33,3 %"]);
  });

  test("une égalité donne plusieurs noms en tête", () => {
    expect(preparer(5, 5, 2, 0).enTete).toEqual(["Yassine A.", "Salma T."]);
  });

  test("le vote blanc compte dans le total, mais ne peut pas gagner", () => {
    const r = preparer(1, 3, 0, 6);
    expect(r.lignes[0].nom).toBe("Vote blanc");
    expect(r.enTete).toEqual(["Salma T."]);
  });

  test("sans aucun vote, tout est à 0 % et personne n'est en tête", () => {
    const r = preparer(0, 0, 0, 0);
    expect(new Set(pourcentages(r))).toEqual(new Set(["0 %"]));
    expect(r.enTete).toEqual([]);
  });
});

test("abreger garde le début et la fin", () => {
  expect(abreger("821312345678904471")).toBe("8213...4471");
  expect(abreger("12345")).toBe("12345");
  expect(abregerAdresse("0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed")).toBe("0x5aAeb...BeAed");
});

test("compter met le pluriel à partir de 2", () => {
  expect([0, 1, 2].map((n) => compter(n, "vote"))).toEqual(["0 vote", "1 vote", "2 votes"]);
});
