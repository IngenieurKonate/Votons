import { buildBabyjub, buildPoseidon } from "../../node_modules/circomlibjs/main.js";
import { describe, expect, test } from "vitest";
import { calculerChemin, calculerRacine } from "../../shared/crypto/arbre.mjs";
import {
  additionnerCles,
  additionner,
  calculerFeuille,
  calculerNullifier,
  calculerParts,
  chiffrerBulletin,
  clePublique,
  creerCleScrutateur,
  creerSecret,
  empreinteSecret,
  encoderCnie,
  G,
  L,
  multiplier,
  NEUTRE,
  P,
  retirerParts,
  retrouverTotal,
} from "../src/services/calculs";

describe("encoderCnie", () => {
  test("retrouve l'exemple du contrat d'interface", () => {
    expect(encoderCnie("ab 123456")).toBe(4702375052605404470n);
    expect(encoderCnie("AB123456")).toBe(0x4142313233343536n);
  });

  test.each(["", "   ", "AB-123", "É123", "A".repeat(32)])("refuse « %s »", (texte) => {
    expect(() => encoderCnie(texte)).toThrow("CnieInvalide");
  });

  test("le plus long numéro accepté reste sous la limite des circuits", () => {
    expect(encoderCnie("Z".repeat(31))).toBeLessThan(P);
  });
});

test("chaque secret est différent et tient dans 31 octets", () => {
  const secrets = Array.from({ length: 100 }, creerSecret);
  expect(new Set(secrets).size).toBe(100);
  for (const secret of secrets) expect(secret).toBeLessThan(2n ** 248n);
});

test("la feuille change si la CNIE ou le code change", () => {
  expect(calculerFeuille(1n, 2n)).toBe(calculerFeuille(1n, 2n));
  expect(calculerFeuille(1n, 2n)).not.toBe(calculerFeuille(2n, 1n));
});

test("le nullifier est le même pour un électeur, mais change à chaque élection", () => {
  expect(calculerNullifier(5n, 1)).toBe(calculerNullifier(5n, 1));
  expect(calculerNullifier(5n, 1)).not.toBe(calculerNullifier(5n, 2));
});

// La bibliothèque entière, sans passer par notre version pour le navigateur
test("les empreintes suivent les formules du contrat d'interface", async () => {
  const poseidon = await buildPoseidon();
  const H = (...nombres) => poseidon.F.toObject(poseidon(nombres));
  // Valeur publique connue de Poseidon(1, 2)
  expect(H(1n, 2n)).toBe(
    7853200120776062878684798364095072458815029376092732009249414926327459813530n,
  );
  expect(empreinteSecret(5n)).toBe(H(5n));
  expect(calculerFeuille(7n, empreinteSecret(5n))).toBe(H(H(7n), H(5n)));
  expect(calculerNullifier(5n, 3)).toBe(H(5n, 3n));
});

describe("courbe Baby Jubjub", () => {
  test("G est celui du contrat d'interface, et L est son ordre", async () => {
    expect(G).toEqual([
      5299619240641551281634865583518297030282874472190772894086521144482721001553n,
      16950150798460657717958625567821834550301663161624707787222815936182638968203n,
    ]);
    expect(multiplier(L, G)).toEqual(NEUTRE);
    const courbe = await buildBabyjub();
    const point = courbe.mulPointEscalar(courbe.Base8, 123456789n);
    expect(clePublique(123456789n)).toEqual(point.map((n) => courbe.F.toObject(n)));
  });

  test("chaque clé de scrutateur est différente et entre 1 et L - 1", () => {
    const { sk, pk } = creerCleScrutateur();
    expect(sk > 0n && sk < L).toBe(true);
    expect(pk).toEqual(multiplier(sk, G));
    expect(creerCleScrutateur().sk).not.toBe(sk);
  });
});

describe("chiffrement", () => {
  const cles = [creerCleScrutateur(), creerCleScrutateur(), creerCleScrutateur()];
  const PK = additionnerCles(cles.map(({ pk }) => pk));

  test("le même choix donne deux bulletins différents", () => {
    const un = chiffrerBulletin(2, PK);
    const deux = chiffrerBulletin(2, PK);
    expect(un.choix).toEqual([0n, 0n, 1n, 0n, 0n, 0n, 0n, 0n, 0n, 0n]);
    expect(new Set([...un.alea, ...deux.alea]).size).toBe(20);
    un.bulletin.forEach((chiffree, i) => expect(chiffree).not.toEqual(deux.bulletin[i]));
  });

  test("3 votes additionnés puis ouverts avec les 3 parts donnent les bonnes voix", () => {
    const votes = [1, 4, 1].map((choix) => chiffrerBulletin(choix, PK).bulletin);
    const totaux = votes[0].map((_, i) =>
      votes.reduce(
        ([ax, ay, bx, by], vote) => [
          ...additionner([ax, ay], vote[i].slice(0, 2)),
          ...additionner([bx, by], vote[i].slice(2)),
        ],
        [...NEUTRE, ...NEUTRE],
      ),
    );
    const parts = cles.map(({ sk }) => calculerParts(sk, totaux));
    const ouvrir = (quelques) =>
      totaux.map((total, i) => retirerParts(total, quelques.map((part) => part[i])));

    expect(ouvrir(parts).map((point) => retrouverTotal(point, 3))).toEqual([
      0, 2, 0, 0, 1, 0, 0, 0, 0, 0,
    ]);
    // Avec 2 parts sur 3, on ne retrouve rien
    expect(() => retrouverTotal(ouvrir(parts.slice(1))[0], 3)).toThrow("ResultatFaux");
  });

  test("une case sans vote donne la part (0, 1)", () => {
    expect(calculerParts(cles[0].sk, [[...NEUTRE, ...NEUTRE]])).toEqual([NEUTRE]);
  });

  test("retrouverTotal s'arrête au maximum", () => {
    expect(retrouverTotal(multiplier(20, G), 20)).toBe(20);
    expect(() => retrouverTotal(multiplier(21, G), 20)).toThrow("ResultatFaux");
  });
});

test("l'arbre de Karamo marche avec nos feuilles et notre version de circomlibjs", async () => {
  const feuilles = [1n, 2n, 3n].map((cnie) => calculerFeuille(cnie, 9n));
  const { voisins, directions } = await calculerChemin(feuilles, 2);
  // calculerNullifier(a, b) est Poseidon(a, b), comme un nœud de l'arbre
  const racine = voisins.reduce(
    (noeud, voisin, n) =>
      directions[n] ? calculerNullifier(voisin, noeud) : calculerNullifier(noeud, voisin),
    feuilles[2],
  );
  expect(racine).toBe(await calculerRacine(feuilles));
});
