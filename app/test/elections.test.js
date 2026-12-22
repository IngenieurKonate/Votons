import { describe, expect, test } from "vitest";
import { lireElection, listerElections } from "../src/services/elections";
import { ETAPE } from "../src/services/etapes";

const elections = await listerElections();

describe("lireElection", () => {
  test("trouve une élection avec un nombre ou avec le texte de l'adresse web", async () => {
    expect((await lireElection(1)).id).toBe(1);
    expect((await lireElection("1")).id).toBe(1);
  });

  test.each(["99", "0", "abc", "", undefined])("refuse le numéro %s", async (id) => {
    await expect(lireElection(id)).rejects.toThrow("ElectionInconnue");
  });
});

test("chaque élection a un numéro différent, à partir de 1", () => {
  expect(elections.map((e) => e.id)).toEqual(elections.map((_, i) => i + 1));
});

// Ces règles viennent du contrat d'interface : elles resteront vraies avec les vrais contrats.
describe.each(elections)("format de l'élection $id : $nom", (e) => {
  test("2 à 9 candidats, puis le vote blanc dans la dernière case", () => {
    expect(e.candidats.at(-1)).toBe("Vote blanc");
    expect(e.candidats.length).toBeGreaterThanOrEqual(3);
    expect(e.candidats.length).toBeLessThanOrEqual(10);
    expect(e.nbCases).toBe(e.candidats.length);
  });

  test("les dates sont en secondes et le vote finit après son début", () => {
    expect(Number.isInteger(e.debutVote)).toBe(true);
    expect(e.finVote).toBeGreaterThan(e.debutVote);
    // En millisecondes, le nombre dépasserait 10 milliards
    expect(e.finVote).toBeLessThan(10_000_000_000);
  });

  test("les officiels ont des adresses valides et toutes différentes", () => {
    expect(e.responsables).toHaveLength(3);
    expect([1, 3]).toContain(e.scrutateurs.length);
    const adresses = [e.admin, e.agent, ...e.responsables, ...e.scrutateurs];
    for (const adresse of adresses) expect(adresse).toMatch(/^0x[0-9a-fA-F]{40}$/);
    expect(new Set(adresses).size).toBe(adresses.length);
  });

  test("pas plus de votes que d'inscrits, ni de vote avant l'étape Vote", () => {
    expect(e.nombreVotes).toBeLessThanOrEqual(e.nombreInscrits);
    if (e.etape < ETAPE.VOTE) expect(e.nombreVotes).toBe(0);
  });

  test("le vote ne commence qu'après 2 validations", () => {
    expect(e.nombreValidations >= 2).toBe(e.etape >= ETAPE.VOTE);
  });

  test("le résultat existe seulement à la fin, et sa somme est le nombre de votes", () => {
    if (e.etape !== ETAPE.RESULTAT) {
      expect(e.resultat).toBeNull();
      return;
    }
    expect(e.resultat).toHaveLength(e.nbCases);
    expect(e.resultat.reduce((a, b) => a + b, 0)).toBe(e.nombreVotes);
  });
});
