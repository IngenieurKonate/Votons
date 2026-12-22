import { describe, expect, test } from "vitest";
import { CLE, contenuFichier, lireFichier, nomFichier, SECRET } from "../src/services/fichiers";

const ELECTION = { id: 1, adresse: "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed" };
const contenu = (changements) =>
  JSON.stringify({ ...JSON.parse(contenuFichier(SECRET, ELECTION, 42n)), ...changements });

test("le nom et le format sont ceux du contrat d'interface", () => {
  expect(nomFichier(SECRET, ELECTION)).toBe("votons-secret-1.json");
  expect(nomFichier(CLE, ELECTION)).toBe("votons-cle-1.json");
  expect(JSON.parse(contenuFichier(SECRET, ELECTION, 42n))).toEqual({
    version: 1,
    election: ELECTION.adresse,
    idElection: "1",
    secret: "42",
  });
  expect(JSON.parse(contenuFichier(CLE, ELECTION, 42n))).toHaveProperty("sk", "42");
});

describe("lireFichier", () => {
  test("retrouve un très grand nombre sans perdre un chiffre", () => {
    const secret = 2n ** 248n - 1n;
    expect(lireFichier(SECRET, ELECTION, contenuFichier(SECRET, ELECTION, secret))).toBe(secret);
  });

  test("accepte l'adresse écrite en minuscules", () => {
    const texte = contenu({ election: ELECTION.adresse.toLowerCase() });
    expect(lireFichier(SECRET, ELECTION, texte)).toBe(42n);
  });

  test.each([
    ["du texte", "bonjour"],
    ["un JSON vide", "null"],
    ["un fichier de clé", contenuFichier(CLE, ELECTION, 42n)],
    ["une autre version", contenu({ version: 2 })],
    ["un secret qui n'est pas un nombre", contenu({ secret: "abc" })],
    ["un secret sans guillemets, qui perdrait des chiffres", contenu({ secret: 42 })],
  ])("refuse %s", (_, texte) => {
    expect(() => lireFichier(SECRET, ELECTION, texte)).toThrow("FichierInvalide");
  });

  test.each([
    ["un autre numéro", { idElection: "2" }],
    ["une autre adresse", { election: "0x" + "1".repeat(40) }],
    ["une adresse abîmée", { election: "0x12" }],
  ])("refuse le fichier d'une autre élection : %s", (_, changements) => {
    expect(() => lireFichier(SECRET, ELECTION, contenu(changements))).toThrow(
      "FichierAutreElection",
    );
  });
});
