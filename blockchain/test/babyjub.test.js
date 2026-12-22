// Étape 1 : la bibliothèque BabyJub donne-t-elle exactement les mêmes résultats que circomlibjs ?
// circomlibjs est la référence : c'est la bibliothèque JavaScript qui va avec les circuits de Michel.
const { expect } = require("chai");
const { ethers } = require("hardhat");
const { randomBytes } = require("crypto");
const { buildBabyjub } = require("circomlibjs");

// Ordre de G (contrat d'interface, partie 2) : les nombres secrets r et sk sont pris entre 1 et L - 1.
const L = 2736030358979909402780800718157159386076813972158567259200215660948447373041n;
const NEUTRE = [0n, 1n];

const aleatoire = () => (BigInt("0x" + randomBytes(32).toString("hex")) % (L - 1n)) + 1n;

describe("Étape 1 · BabyJub : calculs sur la courbe Baby Jubjub", function () {
  let babyJub, F, contrat, G;

  // Conversions entre les points de circomlibjs (éléments du corps) et des nombres BigInt.
  const versNombres = (p) => [F.toObject(p[0]), F.toObject(p[1])];
  const versCircom = ([x, y]) => [F.e(x), F.e(y)];
  const fois = (k, p) => versNombres(babyJub.mulPointEscalar(versCircom(p), k));
  const plus = (p1, p2) => versNombres(babyJub.addPoint(versCircom(p1), versCircom(p2)));
  // Les fonctions du contrat renvoient deux nombres : on les remet sous forme [x, y].
  const point = (resultat) => [resultat[0], resultat[1]];

  before(async function () {
    babyJub = await buildBabyjub();
    F = babyJub.F;
    G = versNombres(babyJub.Base8);
    contrat = await (await ethers.getContractFactory("BabyJubTest")).deploy();
  });

  describe("les constantes", function () {
    it("Q et G sont ceux de circomlib, et G est sur la courbe", async function () {
      const [q, gx, gy] = await contrat.constantes();
      expect(q).to.equal(F.p);
      expect([gx, gy]).to.deep.equal(G);
      expect(await contrat.surCourbe(gx, gy)).to.equal(true);
    });

    it("refuse un point qui n'est pas sur la courbe", async function () {
      expect(await contrat.surCourbe(1n, 1n)).to.equal(false);
    });
  });

  describe("l'addition", function () {
    it("G + G donne le même point que circomlibjs", async function () {
      expect(point(await contrat.ajouter(...G, ...G))).to.deep.equal(plus(G, G));
    });

    it("G + (0, 1) = G : (0, 1) est bien le zéro de l'addition", async function () {
      expect(point(await contrat.ajouter(...G, ...NEUTRE))).to.deep.equal(G);
    });

    it("partir de (0, 0) perdrait tout : (0, 0) + G ne donne pas G", async function () {
      // C'est pourquoi les totaux chiffrés du contrat commenceront à (0, 1), jamais à (0, 0).
      expect(point(await contrat.ajouter(0n, 0n, ...G))).to.not.deep.equal(G);
    });

    it("20 additions de points aléatoires donnent les mêmes résultats que circomlibjs", async function () {
      for (let i = 0; i < 20; i++) {
        const P1 = fois(aleatoire(), G);
        const P2 = fois(aleatoire(), G);
        const resultat = point(await contrat.ajouter(...P1, ...P2));
        expect(resultat).to.deep.equal(plus(P1, P2));
        expect(await contrat.surCourbe(...resultat)).to.equal(true);
      }
    });

    it("l'ordre ne compte pas : P1 + P2 = P2 + P1", async function () {
      const P1 = fois(aleatoire(), G);
      const P2 = fois(aleatoire(), G);
      expect(point(await contrat.ajouter(...P1, ...P2))).to.deep.equal(
        point(await contrat.ajouter(...P2, ...P1))
      );
    });
  });

  describe("l'opposé et la soustraction", function () {
    it("P + (-P) = (0, 1)", async function () {
      const P = fois(aleatoire(), G);
      const moinsP = point(await contrat.opposer(...P));
      expect(point(await contrat.ajouter(...P, ...moinsP))).to.deep.equal(NEUTRE);
    });

    it("(P1 + P2) - P2 = P1", async function () {
      const P1 = fois(aleatoire(), G);
      const P2 = fois(aleatoire(), G);
      const somme = point(await contrat.ajouter(...P1, ...P2));
      expect(point(await contrat.soustraire(...somme, ...P2))).to.deep.equal(P1);
    });
  });

  describe("la multiplication k·P", function () {
    for (const k of [0n, 1n, 2n, 5n, 9n, 20n, 8192n]) {
      it(`${k}·G donne le même point que circomlibjs`, async function () {
        expect(point(await contrat.multiplier(k, ...G))).to.deep.equal(fois(k, G));
      });
    }
  });

  describe("le cas d'usage de Votons : additionner des votes chiffrés sans les ouvrir", function () {
    it("3 votes chiffrés pour une case, additionnés par le contrat, se déchiffrent en 3·G", async function () {
      // Un scrutateur unique (la première version prévue par le cadrage) : clé secrète sk, clé publique PK.
      const sk = aleatoire();
      const PK = fois(sk, G);

      // Chaque électeur chiffre v = 1 pour cette case : A = r·G et B = v·G + r·PK.
      const chiffrer = (v) => {
        const r = aleatoire();
        return { A: fois(r, G), B: plus(fois(v, G), fois(r, PK)) };
      };
      const bulletins = [chiffrer(1n), chiffrer(1n), chiffrer(1n)];

      // Le contrat additionne, en partant du point neutre (0, 1), comme le fera Election.voter.
      let totalA = NEUTRE;
      let totalB = NEUTRE;
      for (const { A, B } of bulletins) {
        totalA = point(await contrat.ajouter(...totalA, ...A));
        totalB = point(await contrat.ajouter(...totalB, ...B));
      }

      // Le scrutateur calcule sa part hors de la blockchain : D = sk · (somme des A).
      const D = fois(sk, totalA);

      // Le contrat retire la part et vérifie que le résultat vaut 3·G : il y a bien 3 voix.
      const tG = point(await contrat.soustraire(...totalB, ...D));
      expect(tG).to.deep.equal(point(await contrat.multiplier(3n, ...G)));
    });
  });

  describe("le coût en gas (relevé pour le rapport)", function () {
    it("mesure une addition et la multiplication 8 192·G", async function () {
      const P1 = fois(aleatoire(), G);
      const P2 = fois(aleatoire(), G);
      const [gasAjout] = await contrat.gasAjout(...P1, ...P2);
      const [gasMult] = await contrat.gasMultiplication(8192n, ...G);
      console.log(`        une addition : ${gasAjout} gas · 8 192·G : ${gasMult} gas`);
      // Garde-fou : une addition qui dépasserait 50 000 gas rendrait voter() trop cher (10 cases × 2 points).
      expect(gasAjout).to.be.lessThan(50000n);
    });
  });
});
