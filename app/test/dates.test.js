import { describe, expect, test } from "vitest";
import { dateComplete, periode } from "../src/services/dates";

// Date locale en secondes, comme dans le contrat. Le test marche dans tous les fuseaux horaires.
const secondes = (...date) => new Date(...date).getTime() / 1000;

describe("dateComplete", () => {
  test("affiche le jour, le mois et l'heure en français", () => {
    expect(dateComplete(secondes(2026, 11, 21, 18, 30))).toBe("21 décembre à 18:30");
  });

  test("écrit les heures et les minutes avec deux chiffres", () => {
    expect(dateComplete(secondes(2026, 0, 5, 9, 5))).toBe("5 janvier à 09:05");
  });
});

describe("periode", () => {
  test("affiche le début et la fin", () => {
    expect(periode(secondes(2026, 11, 18), secondes(2026, 11, 21))).toBe("du 18 déc. au 21 déc.");
  });

  test("accepte une période à cheval sur deux années", () => {
    expect(periode(secondes(2026, 11, 30), secondes(2027, 0, 2))).toBe("du 30 déc. au 2 janv.");
  });
});
