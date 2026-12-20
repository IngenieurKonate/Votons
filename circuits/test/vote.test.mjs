// Le circuit de vote accepte un vote honnête et refuse chaque triche (contrat d'interface, partie 5.1).
import { expect } from "chai";
import {
  additionner,
  calculerFeuille,
  chiffrerCase,
  creerCleScrutateur,
  creerSecret,
  empreinteSecret,
  encoderCnie,
  G,
  multiplier,
  NEUTRE,
  P,
  calculerNullifier,
} from "../../shared/crypto/calculs.mjs";
import { entreeVote, signauxVote } from "../../shared/crypto/preuves.mjs";
import { accepte, compiler, copie } from "./outils.mjs";

const ID = 7n;
const feuilleDe = ({ cnie, secret }) => calculerFeuille(encoderCnie(cnie), empreinteSecret(secret));

describe("Circuit de vote", function () {
  this.timeout(600_000);
  let circuit, electeurs, feuilles, pk;

  before(async () => {
    circuit = await compiler("vote.circom");
    electeurs = ["AB123456", "CD234567", "EF345678", "GH456789"].map((cnie) => ({ cnie, secret: creerSecret() }));
    feuilles = electeurs.map(feuilleDe);
    pk = creerCleScrutateur().pk;
  });

  // Entrée honnête : l'électeur n° i choisit la case `numeroCase` parmi `nbCases`
  const honnete = (i = 0, numeroCase = 1, nbCases = 5) =>
    entreeVote({ ...electeurs[i], idElection: ID, feuilles, nbCases, pk, numeroCase });

  // Rechiffre le bulletin avec des choix quelconques, pour tester une seule règle à la fois
  const avecChoix = (e, choix) => {
    const f = copie(e);
    f.choix = choix.map(BigInt);
    f.bulletin = f.choix.map((v, i) => chiffrerCase(v, f.alea[i], pk));
    return f;
  };

  describe("cas valides", () => {
    it("accepte un vote normal, avec les 46 données publiques dans l'ordre du contrat", async () => {
      const e = await honnete();
      expect(await accepte(circuit, e)).to.equal(true);
      const signaux = signauxVote(e);
      expect(signaux).to.have.length(46);
      expect(signaux.slice(0, 4)).to.deep.equal([e.racine, ID, 5n, e.nullifier].map(String));
      expect(signaux[6 + 4 * 2]).to.equal(String(e.bulletin[2][0])); // la case i commence à 6 + 4·i
    });

    it("accepte chaque électeur, aux places 0 à 3 de l'arbre", async () => {
      for (let i = 0; i < 4; i++) expect(await accepte(circuit, await honnete(i, i))).to.equal(true);
    });

    it("accepte la première, une du milieu et la dernière case d'un bulletin de 10 cases", async () => {
      for (const c of [0, 4, 9]) expect(await accepte(circuit, await honnete(0, c, 10))).to.equal(true);
    });

    it("accepte un électeur à la dernière place de l'arbre (8 191)", async () => {
      const awa = { cnie: "ZZ999999", secret: creerSecret() };
      const liste = [...Array(8191).fill(0n), feuilleDe(awa)];
      const e = await entreeVote({ ...awa, idElection: ID, feuilles: liste, nbCases: 3, pk, numeroCase: 0 });
      expect(await accepte(circuit, e)).to.equal(true);
    });
  });

  describe("triches sur l'inscription", () => {
    const essais = {
      "une autre racine": (e) => (e.racine += 1n),
      "une CNIE non inscrite": (e) => (e.cnie = encoderCnie("XX000000")),
      "un autre secret": (e) => (e.secret = creerSecret()),
      "un voisin modifié dans le chemin": (e) => (e.voisins[3] += 1n),
      "une direction inversée": (e) => (e.directions[0] = 1n - e.directions[0]),
      "une direction qui vaut 2": (e) => (e.directions[1] = 2n),
    };
    for (const [nom, tricher] of Object.entries(essais))
      it(`refuse ${nom}`, async () => {
        const e = copie(await honnete());
        tricher(e);
        expect(await accepte(circuit, e)).to.equal(false);
      });
  });

  it("refuse un intrus non inscrit qui fabrique un faux chemin avec une direction ni 0 ni 1", async () => {
    // Sans la règle 6, le circuit calcule (n + d·(v - n), v - d·(v - n)) : en choisissant v et d,
    // l'intrus retombe sur le vrai premier nœud, puis reprend le chemin de l'électeur n° 0.
    // circuits/scripts/mutation.mjs montre que cette attaque passe si on retire la règle.
    const e = copie(await honnete());
    const mod = (x) => ((x % P) + P) % P;
    const inverse = (x) => {
      let r = 1n, b = mod(x);
      for (let k = P - 2n; k > 0n; k >>= 1n, b = (b * b) % P) if (k & 1n) r = (r * b) % P;
      return r;
    };
    const intrus = { cnie: "XX000000", secret: 999n };
    const n = feuilleDe(intrus);
    const v = mod(feuilles[0] + e.voisins[0] - n);
    Object.assign(e, {
      cnie: encoderCnie(intrus.cnie),
      secret: intrus.secret,
      nullifier: calculerNullifier(intrus.secret, ID),
    });
    e.voisins[0] = v;
    e.directions[0] = mod((feuilles[0] - n) * inverse(mod(v - n)));
    expect(await accepte(circuit, e)).to.equal(false);
  });

  describe("triches sur le nullifier", () => {
    it("refuse un nullifier inventé", async () => {
      const e = await honnete();
      e.nullifier = 12345n;
      expect(await accepte(circuit, e)).to.equal(false);
    });

    it("refuse le nullifier d'une autre élection, ou un autre numéro d'élection", async () => {
      const e = await honnete();
      expect(await accepte(circuit, { ...e, nullifier: calculerNullifier(electeurs[0].secret, ID + 1n) })).to.equal(false);
      expect(await accepte(circuit, { ...e, idElection: ID + 1n })).to.equal(false);
    });

    it("le même électeur donne toujours le même nullifier, quel que soit son choix", async () => {
      expect((await honnete(0, 0)).nullifier).to.equal((await honnete(0, 3)).nullifier);
      expect((await honnete(0, 0)).nullifier).to.not.equal((await honnete(1, 0)).nullifier);
    });
  });

  describe("triches sur le choix", () => {
    const essais = {
      "deux cases remplies": [1, 1, 0, 0, 0, 0, 0, 0, 0, 0],
      "aucune case remplie": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      "une case qui vaut 2": [2, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      "2 et -1, dont la somme vaut 1": [2, P - 1n, 0, 0, 0, 0, 0, 0, 0, 0],
      "une case non utilisée (case 7, avec 5 cases)": [0, 0, 0, 0, 0, 0, 0, 1, 0, 0],
    };
    for (const [nom, choix] of Object.entries(essais))
      it(`refuse ${nom}`, async () => expect(await accepte(circuit, avecChoix(await honnete(0, 0), choix))).to.equal(false));

    it("refuse 2 et -1 chiffrés avec la formule du circuit, qui n'est juste que pour 0 et 1", async () => {
      const e = copie(await honnete(0, 0));
      e.choix = [2n, P - 1n, ...Array(8).fill(0n)];
      const mod = (x) => ((x % P) + P) % P;
      e.bulletin = e.choix.map((v, i) => {
        const vG = [mod(v * G[0]), mod(1n + v * (G[1] - 1n))];
        return [...multiplier(e.alea[i], G), ...additionner(vG, multiplier(e.alea[i], pk))];
      });
      expect(await accepte(circuit, e)).to.equal(false);
    });

    it("refuse nbCases = 0 et nbCases = 11", async () => {
      expect(await accepte(circuit, { ...(await honnete(0, 0)), nbCases: 0n })).to.equal(false);
      expect(await accepte(circuit, { ...(await honnete(0, 0, 10)), nbCases: 11n })).to.equal(false);
    });
  });

  describe("triches sur le chiffrement", () => {
    const essais = {
      "un A modifié": (e) => (e.bulletin[2][0] += 1n),
      "un B modifié (le relayeur change un nombre)": (e) => (e.bulletin[0][3] += 1n),
      "deux cases échangées": (e) => ([e.bulletin[0], e.bulletin[1]] = [e.bulletin[1], e.bulletin[0]]),
      "un chiffrement avec une autre clé": (e) => (e.pk = creerCleScrutateur().pk),
      "un autre aléa que celui du chiffrement": (e) => (e.alea[4] += 1n),
      "une case non utilisée laissée vide au lieu d'être chiffrée": (e) => (e.bulletin[8] = [...NEUTRE, ...NEUTRE]),
    };
    for (const [nom, tricher] of Object.entries(essais))
      it(`refuse ${nom}`, async () => {
        const e = copie(await honnete(0, 1));
        tricher(e);
        expect(await accepte(circuit, e)).to.equal(false);
      });
  });
});
