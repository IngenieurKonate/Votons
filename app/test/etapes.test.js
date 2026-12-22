import { expect, test } from "vitest";
import { ETAPE, NOMS_ETAPES } from "../src/services/etapes";
import { tableau } from "./contrat";

// "Dépouillement" devient "DEPOUILLEMENT"
const sansAccent = (texte) => texte.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase();

const etapesDuContrat = tableau("### 6.1 Les étapes");

test("il y a 6 étapes", () => {
  expect(etapesDuContrat).toHaveLength(6);
  expect(NOMS_ETAPES).toHaveLength(6);
  expect(Object.keys(ETAPE)).toHaveLength(6);
});

test.each(etapesDuContrat)("l'étape %s est %s, comme dans le contrat", (numero, nom) => {
  expect(ETAPE[sansAccent(nom)]).toBe(Number(numero));
  expect(sansAccent(NOMS_ETAPES[numero])).toBe(sansAccent(nom));
});
