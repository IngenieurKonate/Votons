import { describe, expect, test } from "vitest";
import { messageErreur } from "../src/services/erreurs";
import { tableau } from "./contrat";

const INCONNUE = messageErreur("UneErreurQuiNExistePas");
const erreursDuContrat = tableau("### 6.7 Les erreurs");

describe("messageErreur", () => {
  test("le tableau des erreurs du contrat d'interface est bien lu", () => {
    expect(erreursDuContrat).toHaveLength(13);
  });

  test.each(erreursDuContrat)("%s a le message prévu", (code, _sens, message) => {
    expect(messageErreur(code)).toBe(message);
  });

  test.each(["DemandeInvalide", "ReseauIndisponible"])(
    "%s, renvoyée par le relayeur, a son propre message",
    (code) => {
      expect(messageErreur(code)).not.toBe(INCONNUE);
    },
  );

  test("une erreur inconnue ou absente donne un message général", () => {
    expect(INCONNUE).toBe("Une erreur est survenue. Réessayez");
    expect(messageErreur(undefined)).toBe(INCONNUE);
  });
});
