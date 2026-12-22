// Étape 2 : Poseidon et l'arbre de Merkle donnent-ils les mêmes résultats en Solidity et en JavaScript ?
// La référence reste circomlibjs, la bibliothèque qui va avec les circuits de Michel.
const { expect } = require("chai");
const { ethers } = require("hardhat");
const { randomBytes } = require("crypto");
const { buildPoseidon } = require("circomlibjs");
const { calculerRacine, calculerChemin, PROFONDEUR } = require("../../shared/crypto/arbre.mjs");

// Une feuille au hasard, plus petite que P (31 octets), comme une vraie feuille Poseidon(h, e).
const feuilleAleatoire = () => BigInt("0x" + randomBytes(31).toString("hex"));

describe("Étape 2 · Poseidon et l'arbre de Merkle des inscrits", function () {
  let poseidon, H, bibliothequePoseidon;

  // Déploie Poseidon une fois, puis un arbre neuf (vide) relié à cette bibliothèque.
  const nouvelArbre = async () =>
    (
      await ethers.getContractFactory("ArbreMerkleTest", {
        libraries: { PoseidonT3: await bibliothequePoseidon.getAddress() },
      })
    ).deploy();

  before(async function () {
    poseidon = await buildPoseidon();
    H = (a, b) => poseidon.F.toObject(poseidon([a, b]));
    bibliothequePoseidon = await ethers.deployContract("PoseidonT3");
  });

  describe("Poseidon sur la blockchain", function () {
    it("Poseidon(1, 2) donne la valeur de référence de circomlib", async function () {
      const arbre = await nouvelArbre();
      const attendu = 7853200120776062878684798364095072458815029376092732009249414926327459813530n;
      expect(await arbre.poseidon(1n, 2n)).to.equal(attendu);
      expect(H(1n, 2n)).to.equal(attendu);
    });

    it("10 paires au hasard donnent le même résultat que circomlibjs", async function () {
      const arbre = await nouvelArbre();
      for (let i = 0; i < 10; i++) {
        const a = feuilleAleatoire();
        const b = feuilleAleatoire();
        expect(await arbre.poseidon(a, b)).to.equal(H(a, b));
      }
    });

    it("l'ordre compte : Poseidon(a, b) ≠ Poseidon(b, a)", async function () {
      const arbre = await nouvelArbre();
      expect(await arbre.poseidon(1n, 2n)).to.not.equal(await arbre.poseidon(2n, 1n));
    });
  });

  describe("les places vides", function () {
    it("les 14 valeurs écrites en dur dans le contrat sont justes", async function () {
      const arbre = await nouvelArbre();
      let zero = 0n;
      for (let niveau = 0; niveau <= PROFONDEUR; niveau++) {
        expect(await arbre.zero(niveau)).to.equal(zero, `niveau ${niveau}`);
        zero = H(zero, zero);
      }
    });

    it("un arbre vide a la même racine en Solidity et en JavaScript : zero(13)", async function () {
      const arbre = await nouvelArbre();
      const racineVide = await arbre.zero(PROFONDEUR);
      expect(await arbre.racine()).to.equal(racineVide);
      expect(await calculerRacine([])).to.equal(racineVide);
    });
  });

  describe("la racine, en Solidity et en JavaScript", function () {
    it("après chacun des 12 premiers ajouts, les deux racines sont identiques", async function () {
      const arbre = await nouvelArbre();
      const feuilles = [];
      for (let i = 0; i < 12; i++) {
        const feuille = feuilleAleatoire();
        await arbre.ajouter(feuille);
        feuilles.push(feuille);
        expect(await arbre.racine()).to.equal(await calculerRacine(feuilles), `après ${i + 1} feuilles`);
      }
      expect(await arbre.feuilles()).to.deep.equal(feuilles);
    });

    it("chaque ajout change la racine", async function () {
      const arbre = await nouvelArbre();
      const avant = await arbre.racine();
      await arbre.ajouter(feuilleAleatoire());
      expect(await arbre.racine()).to.not.equal(avant);
    });

    it("l'ordre des feuilles compte", async function () {
      const a = feuilleAleatoire();
      const b = feuilleAleatoire();
      expect(await calculerRacine([a, b])).to.not.equal(await calculerRacine([b, a]));
    });

    it("le JavaScript accepte les feuilles écrites en chaînes décimales (format JSON du §3)", async function () {
      const feuilles = [feuilleAleatoire(), feuilleAleatoire()];
      expect(await calculerRacine(feuilles.map(String))).to.equal(await calculerRacine(feuilles));
    });
  });

  describe("le chemin d'un électeur, pour sa preuve de vote", function () {
    it("pour chacune des 11 feuilles, le chemin ramène à la racine du contrat", async function () {
      const arbre = await nouvelArbre();
      const feuilles = Array.from({ length: 11 }, feuilleAleatoire);
      for (const feuille of feuilles) await arbre.ajouter(feuille);
      const racineContrat = await arbre.racine();

      for (let indice = 0; indice < feuilles.length; indice++) {
        const { voisins, directions } = await calculerChemin(feuilles, indice);
        expect(voisins).to.have.length(PROFONDEUR);

        // Ce que fera le circuit de vote : remonter de la feuille à la racine avec les voisins.
        let courant = feuilles[indice];
        for (let n = 0; n < PROFONDEUR; n++) {
          // Les directions suivent les bits de l'indice : 0 = à gauche, 1 = à droite.
          expect(directions[n]).to.equal((indice >> n) & 1);
          courant = directions[n] === 0 ? H(courant, voisins[n]) : H(voisins[n], courant);
        }
        expect(courant).to.equal(racineContrat, `feuille ${indice}`);
      }
    });

    it("refuse un indice qui ne correspond à aucune feuille", async function () {
      const feuilles = [feuilleAleatoire(), feuilleAleatoire()];
      for (const indice of [-1, 2, 1.5]) {
        let erreur = null;
        try {
          await calculerChemin(feuilles, indice);
        } catch (e) {
          erreur = e.message;
        }
        expect(erreur).to.equal("IndiceInvalide");
      }
    });
  });

  describe("le coût en gas (relevé pour le rapport)", function () {
    it("mesure l'ajout d'une feuille, que paiera l'agent à chaque inscription", async function () {
      const arbre = await nouvelArbre();
      const premier = await (await arbre.ajouter(feuilleAleatoire())).wait();
      const second = await (await arbre.ajouter(feuilleAleatoire())).wait();
      console.log(`        1er ajout : ${premier.gasUsed} gas · 2e ajout : ${second.gasUsed} gas`);
      // Garde-fou : une inscription doit rester loin de la limite d'un bloc (30 millions de gas).
      expect(second.gasUsed).to.be.lessThan(1000000n);
    });
  });
});
