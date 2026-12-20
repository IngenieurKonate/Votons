// Le circuit de déchiffrement : une preuve pour les 10 cases (contrat d'interface, partie 5.2).
import { expect } from "chai";
import {
  calculerParts,
  chiffrerCase,
  creerCleScrutateur,
  G,
  multiplier,
  NEUTRE,
  additionner,
} from "../../shared/crypto/calculs.mjs";
import { entreeCle, entreeDechiffrement, signauxDechiffrement } from "../../shared/crypto/preuves.mjs";
import { accepte, compiler, copie } from "./outils.mjs";

describe("Circuit de déchiffrement", function () {
  this.timeout(600_000);
  let circuit, cle, A, honnete;

  before(async () => {
    circuit = await compiler("decrypt.circom");
    cle = creerCleScrutateur();
    // 5 cases utilisées avec des votes, 5 cases vides à (0, 1), comme dans le contrat
    A = Array.from({ length: 10 }, (_, i) => (i < 5 ? chiffrerCase(1n, 1000n + BigInt(i), G).slice(0, 2) : NEUTRE));
    honnete = entreeDechiffrement({ ...cle, A, D: calculerParts(cle.sk, A) });
  });

  it("accepte les parts honnêtes, avec les 42 données publiques dans l'ordre du contrat", async () => {
    expect(await accepte(circuit, honnete)).to.equal(true);
    const signaux = signauxDechiffrement(honnete);
    expect(signaux).to.have.length(42);
    expect(signaux.slice(0, 2)).to.deep.equal(cle.pk.map(String));
    expect(signaux.slice(22, 24)).to.deep.equal(honnete.D[0].map(String));
  });

  it("accepte la preuve de création de clé : A = G et D = pk dans les 10 cases", async () => {
    expect(await accepte(circuit, entreeCle(cle, G))).to.equal(true);
  });

  it("accepte une élection sans aucun vote : A et D valent (0, 1) partout", async () => {
    const vide = Array(10).fill(NEUTRE);
    expect(await accepte(circuit, entreeDechiffrement({ ...cle, A: vide, D: vide }))).to.equal(true);
  });

  const essais = {
    "une part falsifiée": (e) => (e.D[1] = additionner(e.D[1], G)),
    "une part non nulle pour une case vide": (e) => (e.D[7] = G),
    "le point (0, -1) à la place d'une case vide": (e) => (e.A[7] = [0n, NEUTRE[1] - 2n]),
    "une autre clé secrète": (e) => (e.sk = creerCleScrutateur().sk),
    "une clé publique qui n'est pas celle du scrutateur": (e) => (e.pk = creerCleScrutateur().pk),
    "une part calculée sur un autre total": (e) => (e.D[0] = multiplier(e.sk, G)),
    "une clé secrète trop grande (2^251 de plus)": (e) => (e.sk += 1n << 251n),
  };
  for (const [nom, tricher] of Object.entries(essais))
    it(`refuse ${nom}`, async () => {
      const e = copie(honnete);
      tricher(e);
      expect(await accepte(circuit, e)).to.equal(false);
    });
});
