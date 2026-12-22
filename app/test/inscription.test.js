import { describe, expect, test } from "vitest";
import { empreinteSecret, P } from "../src/services/calculs";
import { contenuFichier, SECRET as SECRET_FICHIER } from "../src/services/fichiers";
import { estInscrit, feuilleAgent, feuilleElecteur, cartesInscrites, lireCode, lireCodeRecu, lireListe, noterCartes } from "../src/services/inscription";
import { blocageDates } from "../src/services/vote";

const SECRET = 123456789n;
const CODE = String(empreinteSecret(SECRET));

test("l'agent et l'électeur calculent la même empreinte, chacun de son côté", () => {
  expect(feuilleAgent("ab 123456", ` ${CODE} `)).toBe(feuilleElecteur("AB123456", SECRET));
});

test("estInscrit demande le bon numéro et le bon secret", () => {
  const election = { feuilles: ["1", String(feuilleAgent("AB123456", CODE))] };
  expect(estInscrit(election, "ab123456", SECRET)).toBe(true);
  expect(estInscrit(election, "AB123457", SECRET)).toBe(false);
  expect(estInscrit(election, "AB123456", SECRET + 1n)).toBe(false);
});

describe("lireCode", () => {
  test("accepte un code collé avec des espaces ou des retours à la ligne", () => {
    expect(lireCode(" 12 3\n")).toBe(123n);
  });

  test.each(["", "0", "12a", "-5", "1.5", String(P)])("refuse « %s »", (texte) => {
    expect(() => lireCode(texte)).toThrow("CodeInvalide");
  });
});

describe("lireCodeRecu", () => {
  test("lit le contenu du fichier texte ou du code QR de l'électeur", () => {
    expect(lireCodeRecu(`${CODE}\n`)).toBe(CODE);
  });

  test("refuse le fichier secret, que l'agent ne doit jamais avoir", () => {
    const election = { id: 1, adresse: "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed" };
    expect(() => lireCodeRecu(contenuFichier(SECRET_FICHIER, election, SECRET))).toThrow("FichierSecretAgent");
  });

  test.each(["", "https://exemple.org", String(P)])("refuse un autre contenu : « %s »", (texte) => {
    expect(() => lireCodeRecu(texte)).toThrow("CodeInvalide");
  });
});

describe("lireListe", () => {
  const code = (secret) => String(empreinteSecret(secret));
  const feuille = (cnie, secret) => feuilleElecteur(cnie, secret);

  test("accepte plusieurs écritures et ignore les titres et les lignes vides", () => {
    const { prets, problemes } = lireListe(
      ["Nom ; CNIE ; Code", `Awa ; AB 123456 ; ${code(1n)}`, "", `LX1;${code(2n)}`, `LX2\t${code(3n)}\r`, `LX 3 ${code(4n)}`].join("\n"),
    );
    expect(problemes).toEqual([]);
    expect(prets.map((e) => e.feuille)).toEqual([feuille("AB123456", 1n), feuille("LX1", 2n), feuille("LX2", 3n), feuille("LX3", 4n)]);
  });

  test("signale chaque ligne fausse avec son numéro, et garde les bonnes", () => {
    const deja = [String(feuille("LX9", 9n))];
    const { prets, problemes } = lireListe(
      [`LX1;${code(1n)}`, "AB 123456", "LX2;12a", `LX-3;${code(3n)}`, `LX9;${code(9n)}`, `LX1;${code(1n)}`, `lx 1;${code(5n)}`].join("\n"),
      deja,
    );
    expect(prets).toHaveLength(1);
    expect(problemes.map((p) => [p.ligne, p.erreur])).toEqual([
      [2, "LigneIncomplete"],
      [3, "CodeInvalide"],
      [4, "CnieInvalide"],
      [5, "DejaInscrit"],
      [6, "DejaInscrit"],
      [7, "CnieEnDouble"],
    ]);
  });

  test("une carte déjà inscrite reste refusée après l'envoi, même avec un autre code", () => {
    const { prets } = lireListe(`LX1;${code(1n)}`);
    noterCartes(77, prets.map((e) => e.numero));
    const suite = (id) => lireListe(`lx 1;${code(2n)}`, [String(prets[0].feuille)], cartesInscrites(id));
    expect(suite(77).problemes.map((p) => p.erreur)).toEqual(["CnieEnDouble"]);
    expect(suite(78).prets).toHaveLength(1); // une autre élection n'est pas concernée
  });
});

test("blocageDates : début compris, fin non comprise", () => {
  const election = { debutVote: 100, finVote: 200 };
  expect([99, 100, 199, 200].map((t) => blocageDates(election, t))).toEqual([
    "avant",
    undefined,
    undefined,
    "apres",
  ]);
});
