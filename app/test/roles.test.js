import { describe, expect, test } from "vitest";
import { ETAPE } from "../src/services/etapes";
import { aFaire, comptesDuRole, OFFICIELS, roleDuCompte } from "../src/services/roles";

const election = {
  admin: "0xAdmin",
  agent: "0xAgent",
  responsables: ["0xR1", "0xR2", "0xR3"],
  scrutateurs: ["0xS1", "0xS2", "0xS3"],
  etape: ETAPE.CREATION,
  finVote: 2000,
  cles: {},
  nombreCles: 0,
  valides: [],
  parts: {},
};
const a = (etape, plus) => ({ ...election, etape, ...plus });

describe("rôle d'un compte", () => {
  test("chaque page d'officiel connaît ses comptes", () => {
    for (const { chemin } of OFFICIELS) expect(comptesDuRole(election, chemin).length).toBeGreaterThan(0);
  });
  test("retrouve le rôle, ou rien pour un inconnu", () => {
    expect(roleDuCompte(election, "0xAdmin").chemin).toBe("administrateur");
    expect(roleDuCompte(election, "0xR2").chemin).toBe("responsable");
    expect(roleDuCompte(election, "0xInconnu")).toBeUndefined();
  });
});

describe("ce que l'officiel doit faire", () => {
  test("l'administrateur ouvre les inscriptions quand toutes les clés sont là", () => {
    expect(aFaire(election, "administrateur", "0xAdmin", 1000)).toBeUndefined();
    expect(aFaire(a(ETAPE.CREATION, { nombreCles: 3 }), "administrateur", "0xAdmin", 1000)).toBe("Ouvrir les inscriptions");
  });
  test("l'administrateur ferme le vote seulement après la date de fin", () => {
    expect(aFaire(a(ETAPE.VOTE), "administrateur", "0xAdmin", 1000)).toBeUndefined();
    expect(aFaire(a(ETAPE.VOTE), "administrateur", "0xAdmin", 2000)).toBe("Fermer le vote");
  });
  test("l'agent inscrit seulement pendant les inscriptions", () => {
    expect(aFaire(a(ETAPE.INSCRIPTIONS), "agent", "0xAgent", 0)).toBe("Inscrire les électeurs");
    expect(aFaire(a(ETAPE.VALIDATION), "agent", "0xAgent", 0)).toBeUndefined();
  });
  test("un responsable valide une seule fois", () => {
    expect(aFaire(a(ETAPE.VALIDATION), "responsable", "0xR1", 0)).toBe("Valider la liste");
    expect(aFaire(a(ETAPE.VALIDATION, { valides: ["0xR1"] }), "responsable", "0xR1", 0)).toBeUndefined();
  });
  test("un scrutateur publie sa clé, puis sa part, puis le résultat", () => {
    expect(aFaire(election, "scrutateur", "0xS1", 0)).toBe("Publier votre clé");
    expect(aFaire(a(ETAPE.CREATION, { cles: { "0xS1": ["1", "2"] } }), "scrutateur", "0xS1", 0)).toBeUndefined();
    expect(aFaire(a(ETAPE.DEPOUILLEMENT), "scrutateur", "0xS1", 0)).toBe("Ouvrir votre serrure");
    expect(aFaire(a(ETAPE.DEPOUILLEMENT, { parts: { "0xS1": true } }), "scrutateur", "0xS1", 0)).toBeUndefined();
    const toutes = { "0xS1": true, "0xS2": true, "0xS3": true };
    expect(aFaire(a(ETAPE.DEPOUILLEMENT, { parts: toutes }), "scrutateur", "0xS1", 0)).toBe("Publier le résultat");
  });
});
