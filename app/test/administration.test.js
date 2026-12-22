import { describe, expect, test } from "vitest";
import { actionsAdmin } from "../src/services/administration";
import { ETAPE } from "../src/services/etapes";

const actions = (etape, nombreCles = 3) =>
  actionsAdmin({ etape, nombreCles, scrutateurs: ["a", "b", "c"] });
const statuts = (etape) => actions(etape).map((a) => a.statut);

describe("actionsAdmin", () => {
  test("une seule action est possible à la fois", () => {
    expect(statuts(ETAPE.CREATION)).toEqual(["possible", "plusTard", "plusTard"]);
    expect(statuts(ETAPE.INSCRIPTIONS)).toEqual(["fait", "possible", "plusTard"]);
    expect(statuts(ETAPE.VOTE)).toEqual(["fait", "fait", "possible"]);
  });

  test("aucune action pendant la validation", () => {
    expect(statuts(ETAPE.VALIDATION)).toEqual(["fait", "fait", "plusTard"]);
  });

  test.each([ETAPE.DEPOUILLEMENT, ETAPE.RESULTAT])("tout est fait à l'étape %i", (etape) => {
    expect(statuts(etape)).toEqual(["fait", "fait", "fait"]);
  });

  test("seule une clé manquante donne une raison écrite", () => {
    expect(actions(ETAPE.CREATION).map((a) => a.raison)).toEqual([undefined, undefined, undefined]);
    expect(actions(ETAPE.CREATION, 2)[0].raison).toBe("Il manque la clé d'un scrutateur");
    expect(actions(ETAPE.CREATION, 0)[0].raison).toBe("Il manque les clés de 3 scrutateurs");
  });

  test("le bouton d'une action faite dit ce qui est fait", () => {
    expect(actions(ETAPE.VOTE).map((a) => a.fait)).toEqual([
      "Inscriptions ouvertes",
      "Inscriptions fermées",
      "Vote fermé",
    ]);
  });
});
