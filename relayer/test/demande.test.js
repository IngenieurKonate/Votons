import { describe, expect, test } from "vitest";
import { lireDemande } from "../demande.js";
import { demande, ELECTION } from "./exemples.js";

test("convertit les textes en nombres, sans changer leur ordre", () => {
  const lue = lireDemande(demande({ election: ELECTION.toLowerCase() }));
  expect(lue.election).toBe(ELECTION);
  expect(lue.preuve).toEqual({ a: [1n, 2n], b: [[3n, 4n], [5n, 6n]], c: [7n, 8n] });
  expect(lue.nullifier).toBe(42n);
  expect(lue.bulletin.flat()).toEqual(Array.from({ length: 40 }, (_, i) => BigInt(100 + i)));
});

test("ne garde aucun champ en trop", () => {
  const lue = lireDemande(demande({ secret: "123", cnie: "AB123456" }));
  expect(Object.keys(lue)).toEqual(["election", "preuve", "nullifier", "bulletin"]);
});

test("accepte le plus grand uint256 et refuse le suivant", () => {
  const max = 2n ** 256n - 1n;
  expect(lireDemande(demande({ nullifier: String(max) })).nullifier).toBe(max);
  expect(() => lireDemande(demande({ nullifier: String(max + 1n) }))).toThrow("DemandeInvalide");
});

describe("refuse", () => {
  const { preuve, bulletin } = demande();
  test.each([
    ["un corps absent", undefined],
    ["un corps vide", {}],
    ["une liste", []],
    ["une adresse fausse", demande({ election: "0x1234" })],
    ["une adresse sans 0x", demande({ election: ELECTION.slice(2) })],
    ["un nullifier en nombre JSON", demande({ nullifier: 42 })],
    ["un nullifier négatif", demande({ nullifier: "-1" })],
    ["un nullifier en hexadécimal", demande({ nullifier: "0x2a" })],
    ["une preuve absente", demande({ preuve: undefined })],
    ["une preuve trop courte", demande({ preuve: { ...preuve, a: ["1"] } })],
    ["une preuve mal rangée", demande({ preuve: { ...preuve, b: ["3", "4", "5", "6"] } })],
    ["un bulletin de 9 cases", demande({ bulletin: bulletin.slice(1) })],
    ["un bulletin de 11 cases", demande({ bulletin: [...bulletin, bulletin[0]] })],
    ["une case incomplète", demande({ bulletin: bulletin.with(3, ["1", "2", "3"]) })],
  ])("%s", (_, corps) => {
    expect(() => lireDemande(corps)).toThrow("DemandeInvalide");
  });
});
