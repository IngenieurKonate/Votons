// Étape 4 : clés des scrutateurs, inscription des électeurs et validation de la liste.
const { expect } = require("chai");
const { ethers, network } = require("hardhat");
const { loadFixture } = require("@nomicfoundation/hardhat-network-helpers");
const { buildBabyjub, buildPoseidon } = require("circomlibjs");
const { calculerRacine } = require("../../shared/crypto/arbre.mjs");
const { ETAPE, PREUVE_VIDE, deployerVotons, creer } = require("./outils");

const P = 21888242871839275222246405745257275088548364400416034343698204186575808495617n;
const CAPACITE = 8192;

// Outils Baby Jubjub et Poseidon de circomlibjs, la référence des circuits de Michel
let babyJub, F, G, poseidon;
const versNombres = (p) => [F.toObject(p[0]), F.toObject(p[1])];
const versCircom = ([x, y]) => [F.e(x), F.e(y)];
const cleDe = (sk) => versNombres(babyJub.mulPointEscalar(babyJub.Base8, sk));
const plus = (p1, p2) => versNombres(babyJub.addPoint(versCircom(p1), versCircom(p2)));
const oppose = ([x, y]) => [(P - x) % P, y];
const hash = (...entrees) => F.toObject(poseidon(entrees));

// Morceaux de clé des 3 scrutateurs (fixés pour que les tests soient reproductibles)
const SK = [123456789n, 987654321n, 555555555n];

// Les données publiques que decrypt.circom attend pour la preuve de clé (partie 5.2)
function signauxDeCle(pk) {
  const signaux = [pk[0], pk[1]];
  for (let i = 0; i < 10; i++) signaux.push(G[0], G[1]); // A[i] = G
  for (let i = 0; i < 10; i++) signaux.push(pk[0], pk[1]); // D[i] = pk
  return signaux;
}

// ---------------------------------------------------------------- les étapes de départ

async function electionCreee() {
  const c = await deployerVotons();
  const election = await creer(c.factory, c.tetouan());
  const cles = SK.map(cleDe);
  return { ...c, election, cles, scrutateurs: [c.s1, c.s2, c.s3] };
}

async function inscriptionsOuvertes() {
  const c = await electionCreee();
  for (let i = 0; i < 3; i++) {
    await c.election.connect(c.scrutateurs[i]).publierCle(c.cles[i], PREUVE_VIDE);
  }
  await c.election.ouvrirInscriptions();
  return c;
}

// Feuilles de 3 électeurs : f = Poseidon(Poseidon(cnie), Poseidon(secret)) (partie 4)
function feuillesExemple() {
  return [
    [4702375052605404470n, 20261219n], // Awa : CNIE « AB123456 » (partie 3) et son secret
    [4702375052605404471n, 31415926n],
    [4702375052605404472n, 27182818n],
  ].map(([cnie, secret]) => hash(hash(cnie), hash(secret)));
}

async function listeFermee() {
  const c = await inscriptionsOuvertes();
  const feuilles = feuillesExemple();
  for (const f of feuilles) await c.election.connect(c.agent).inscrire(f);
  await c.election.fermerInscriptions();
  return { ...c, feuilles };
}

// ---------------------------------------------------------------- les tests

describe("Étape 4 : clés, inscriptions et validation de la liste", function () {
  before(async function () {
    babyJub = await buildBabyjub();
    F = babyJub.F;
    G = versNombres(babyJub.Base8);
    poseidon = await buildPoseidon();
  });

  describe("publierCle : chaque scrutateur publie sa clé", function () {
    it("enregistre la clé et l'annonce avec ClePubliee", async function () {
      const { election, s1, s2, cles } = await loadFixture(electionCreee);
      await expect(election.connect(s1).publierCle(cles[0], PREUVE_VIDE))
        .to.emit(election, "ClePubliee")
        .withArgs(s1.address, cles[0]);
      expect(await election.clePubliqueDe(s1.address)).to.deep.equal(cles[0]);
      expect(await election.clePubliqueDe(s2.address)).to.deep.equal([0n, 0n]);
    });

    it("donne au vérificateur exactement pk, puis G et pk dans les 10 cases", async function () {
      const { election, fauxDechiffrement, s1, s2, cles } = await loadFixture(electionCreee);
      await fauxDechiffrement.exigerSignaux(signauxDeCle(cles[0]));
      await expect(election.connect(s1).publierCle(cles[0], PREUVE_VIDE)).to.not.be.reverted;
      // Une autre clé donne d'autres données publiques : le vérificateur dit non
      await expect(election.connect(s2).publierCle(cles[1], PREUVE_VIDE)).to.be.revertedWithCustomError(
        election,
        "PreuveInvalide",
      );
    });

    it("refuse une fausse preuve (PreuveInvalide)", async function () {
      const { election, fauxDechiffrement, s1, cles } = await loadFixture(electionCreee);
      await fauxDechiffrement.choisirReponse(false);
      await expect(election.connect(s1).publierCle(cles[0], PREUVE_VIDE)).to.be.revertedWithCustomError(
        election,
        "PreuveInvalide",
      );
    });

    it("refuse quelqu'un qui n'est pas scrutateur (NonAutorise)", async function () {
      const { election, admin, r1, autre, cles } = await loadFixture(electionCreee);
      for (const compte of [admin, r1, autre]) {
        await expect(election.connect(compte).publierCle(cles[0], PREUVE_VIDE)).to.be.revertedWithCustomError(
          election,
          "NonAutorise",
        );
      }
    });

    it("refuse une deuxième clé du même scrutateur (DejaFait)", async function () {
      const { election, s1, cles } = await loadFixture(electionCreee);
      await election.connect(s1).publierCle(cles[0], PREUVE_VIDE);
      await expect(election.connect(s1).publierCle(cles[1], PREUVE_VIDE)).to.be.revertedWithCustomError(
        election,
        "DejaFait",
      );
    });

    it("refuse la clé (0, 1) et un point hors de la courbe (ParametresInvalides)", async function () {
      const { election, s1 } = await loadFixture(electionCreee);
      for (const pk of [[0n, 1n], [1n, 2n]]) {
        await expect(election.connect(s1).publierCle(pk, PREUVE_VIDE)).to.be.revertedWithCustomError(
          election,
          "ParametresInvalides",
        );
      }
    });

    it("refuse un nombre à partir de p (PreuveInvalide)", async function () {
      const { election, s1, cles } = await loadFixture(electionCreee);
      await expect(
        election.connect(s1).publierCle([cles[0][0] + P, cles[0][1]], PREUVE_VIDE),
      ).to.be.revertedWithCustomError(election, "PreuveInvalide");
    });

    it("refuse une clé après l'ouverture des inscriptions (MauvaiseEtape)", async function () {
      const { election, s1, cles } = await loadFixture(inscriptionsOuvertes);
      await expect(election.connect(s1).publierCle(cles[0], PREUVE_VIDE)).to.be.revertedWithCustomError(
        election,
        "MauvaiseEtape",
      );
    });
  });

  describe("ouvrirInscriptions : l'admin ouvre, le contrat calcule PK", function () {
    it("refuse tant qu'il manque une clé (ClesManquantes)", async function () {
      const { election, s1, s2, cles } = await loadFixture(electionCreee);
      await election.connect(s1).publierCle(cles[0], PREUVE_VIDE);
      await election.connect(s2).publierCle(cles[1], PREUVE_VIDE);
      await expect(election.ouvrirInscriptions()).to.be.revertedWithCustomError(election, "ClesManquantes");
    });

    it("refuse quelqu'un d'autre que l'admin (NonAutorise)", async function () {
      const { election, agent } = await loadFixture(electionCreee);
      await expect(election.connect(agent).ouvrirInscriptions()).to.be.revertedWithCustomError(
        election,
        "NonAutorise",
      );
    });

    it("calcule PK = PK_1 + PK_2 + PK_3, comme circomlibjs, et passe à Inscriptions", async function () {
      const { election, scrutateurs, cles } = await loadFixture(electionCreee);
      for (let i = 0; i < 3; i++) await election.connect(scrutateurs[i]).publierCle(cles[i], PREUVE_VIDE);
      expect(await election.clePublique()).to.deep.equal([0n, 0n]);

      await expect(election.ouvrirInscriptions())
        .to.emit(election, "EtapeChangee")
        .withArgs(ETAPE.Inscriptions);

      expect(await election.clePublique()).to.deep.equal(plus(plus(cles[0], cles[1]), cles[2]));
      expect(await election.etape()).to.equal(ETAPE.Inscriptions);
    });

    it("avec un seul scrutateur, PK est sa clé", async function () {
      const { factory, tetouan, s1 } = await loadFixture(deployerVotons);
      const election = await creer(factory, { ...tetouan(), scrutateurs: [s1.address] });
      const pk = cleDe(SK[0]);
      await election.connect(s1).publierCle(pk, PREUVE_VIDE);
      await election.ouvrirInscriptions();
      expect(await election.clePublique()).to.deep.equal(pk);
    });

    it("refuse des clés qui s'annulent : PK vaudrait (0, 1) (ParametresInvalides)", async function () {
      const { election, scrutateurs, cles } = await loadFixture(electionCreee);
      const piege = oppose(plus(cles[0], cles[1])); // PK_3 = -(PK_1 + PK_2)
      await election.connect(scrutateurs[0]).publierCle(cles[0], PREUVE_VIDE);
      await election.connect(scrutateurs[1]).publierCle(cles[1], PREUVE_VIDE);
      await election.connect(scrutateurs[2]).publierCle(piege, PREUVE_VIDE);
      await expect(election.ouvrirInscriptions()).to.be.revertedWithCustomError(election, "ParametresInvalides");
    });

    it("ne peut pas ouvrir deux fois (MauvaiseEtape)", async function () {
      const { election } = await loadFixture(inscriptionsOuvertes);
      await expect(election.ouvrirInscriptions()).to.be.revertedWithCustomError(election, "MauvaiseEtape");
    });
  });

  describe("inscrire : l'agent ajoute les électeurs à l'arbre", function () {
    it("ajoute les feuilles, les annonce et donne la même racine que shared/crypto/arbre.mjs", async function () {
      const { election, agent } = await loadFixture(inscriptionsOuvertes);
      const feuilles = feuillesExemple();
      for (let i = 0; i < feuilles.length; i++) {
        await expect(election.connect(agent).inscrire(feuilles[i]))
          .to.emit(election, "ElecteurInscrit")
          .withArgs(i, feuilles[i]);
      }
      expect(await election.nombreInscrits()).to.equal(3n);
      expect(await election.feuilles()).to.deep.equal(feuilles);
      expect(await election.racine()).to.equal(await calculerRacine(feuilles));
    });

    it("donne la racine de l'arbre vide tant que personne n'est inscrit", async function () {
      const { election } = await loadFixture(inscriptionsOuvertes);
      expect(await election.racine()).to.equal(await calculerRacine([]));
    });

    it("refuse quelqu'un d'autre que l'agent (NonAutorise)", async function () {
      const { election, admin } = await loadFixture(inscriptionsOuvertes);
      await expect(election.connect(admin).inscrire(feuillesExemple()[0])).to.be.revertedWithCustomError(
        election,
        "NonAutorise",
      );
    });

    it("refuse 0 (la place vide) et les nombres à partir de p, accepte p - 1", async function () {
      const { election, agent } = await loadFixture(inscriptionsOuvertes);
      for (const f of [0n, P, P + 5n]) {
        await expect(election.connect(agent).inscrire(f)).to.be.revertedWithCustomError(
          election,
          "ParametresInvalides",
        );
      }
      await expect(election.connect(agent).inscrire(P - 1n)).to.not.be.reverted;
    });

    it("refuse un électeur déjà inscrit (DejaInscrit)", async function () {
      const { election, agent } = await loadFixture(inscriptionsOuvertes);
      const [f] = feuillesExemple();
      await election.connect(agent).inscrire(f);
      await expect(election.connect(agent).inscrire(f)).to.be.revertedWithCustomError(election, "DejaInscrit");
    });

    it("refuse d'inscrire avant l'ouverture ou après la fermeture (MauvaiseEtape)", async function () {
      const avant = await loadFixture(electionCreee);
      await expect(avant.election.connect(avant.agent).inscrire(1n)).to.be.revertedWithCustomError(
        avant.election,
        "MauvaiseEtape",
      );
      const apres = await loadFixture(listeFermee);
      await expect(apres.election.connect(apres.agent).inscrire(1n)).to.be.revertedWithCustomError(
        apres.election,
        "MauvaiseEtape",
      );
    });

    it("refuse le 8 193e électeur (ListePleine)", async function () {
      const { election, agent } = await loadFixture(inscriptionsOuvertes);
      const adresse = await election.getAddress();
      const lireCase0 = async () => BigInt(await ethers.provider.getStorage(adresse, 0));

      // Inscrire 8 192 électeurs un par un prendrait plusieurs minutes. On vérifie d'abord que la
      // case mémoire 0 contient bien le nombre d'inscrits, puis on y écrit 8 192 directement.
      await election.connect(agent).inscrire(11n);
      await election.connect(agent).inscrire(22n);
      expect(await lireCase0()).to.equal(2n);
      await network.provider.send("hardhat_setStorageAt", [adresse, "0x0", ethers.toBeHex(CAPACITE, 32)]);
      expect(await election.nombreInscrits()).to.equal(BigInt(CAPACITE));

      await expect(election.connect(agent).inscrire(33n)).to.be.revertedWithCustomError(election, "ListePleine");
    });
  });

  describe("inscrirePlusieurs : l'agent inscrit une liste en une transaction", function () {
    it("donne exactement le même arbre que des inscriptions une par une", async function () {
      const { election, agent } = await loadFixture(inscriptionsOuvertes);
      const feuilles = [...feuillesExemple(), 11n, 22n];
      await election.connect(agent).inscrire(feuilles[0]); // les deux façons se mélangent
      const envoi = election.connect(agent).inscrirePlusieurs(feuilles.slice(1));
      for (let i = 1; i < feuilles.length; i++) {
        await expect(envoi).to.emit(election, "ElecteurInscrit").withArgs(i, feuilles[i]);
      }
      expect(await election.feuilles()).to.deep.equal(feuilles);
      expect(await election.racine()).to.equal(await calculerRacine(feuilles));
    });

    it("tout ou rien : un seul électeur refusé annule toute la liste", async function () {
      const { election, agent } = await loadFixture(inscriptionsOuvertes);
      await election.connect(agent).inscrire(5n);
      const cas = [
        [[11n, 5n, 22n], "DejaInscrit"], // déjà inscrit avant
        [[11n, 22n, 11n], "DejaInscrit"], // deux fois dans la même liste
        [[11n, 0n], "ParametresInvalides"],
        [[11n, P], "ParametresInvalides"],
        [[], "ParametresInvalides"],
      ];
      for (const [liste, erreur] of cas) {
        await expect(election.connect(agent).inscrirePlusieurs(liste)).to.be.revertedWithCustomError(election, erreur);
      }
      expect(await election.feuilles()).to.deep.equal([5n]);
      expect(await election.racine()).to.equal(await calculerRacine([5n]));
    });

    it("refuse quelqu'un d'autre que l'agent, et une autre étape", async function () {
      const { election, admin } = await loadFixture(inscriptionsOuvertes);
      await expect(election.connect(admin).inscrirePlusieurs([1n])).to.be.revertedWithCustomError(
        election,
        "NonAutorise",
      );
      for (const etat of [electionCreee, listeFermee]) {
        const c = await loadFixture(etat);
        await expect(c.election.connect(c.agent).inscrirePlusieurs([1n])).to.be.revertedWithCustomError(
          c.election,
          "MauvaiseEtape",
        );
      }
    });

    it("s'arrête à la dernière place (ListePleine)", async function () {
      const { election, agent } = await loadFixture(inscriptionsOuvertes);
      const adresse = await election.getAddress();
      await network.provider.send("hardhat_setStorageAt", [adresse, "0x0", ethers.toBeHex(CAPACITE - 1, 32)]);
      await expect(election.connect(agent).inscrirePlusieurs([11n, 22n])).to.be.revertedWithCustomError(
        election,
        "ListePleine",
      );
      await expect(election.connect(agent).inscrirePlusieurs([11n])).to.not.be.reverted;
    });

    it("20 électeurs tiennent dans une transaction Ethereum (16 777 216 de gaz au plus)", async function () {
      const { election, agent } = await loadFixture(inscriptionsOuvertes);
      const liste = Array.from({ length: 20 }, (_, i) => hash(BigInt(i + 1), 7n));
      const { gasUsed } = await (await election.connect(agent).inscrirePlusieurs(liste)).wait();
      console.log(`      20 inscriptions d'un coup : ${gasUsed} de gaz, soit ${gasUsed / 20n} par électeur`);
      expect(gasUsed).to.be.lessThan(16_777_216n * 9n / 10n); // avec 10 % de marge
    });
  });

  describe("fermerInscriptions : l'admin fige la liste", function () {
    it("passe à Validation", async function () {
      const { election } = await loadFixture(inscriptionsOuvertes);
      await expect(election.fermerInscriptions()).to.emit(election, "EtapeChangee").withArgs(ETAPE.Validation);
      expect(await election.etape()).to.equal(ETAPE.Validation);
    });

    it("refuse quelqu'un d'autre que l'admin (NonAutorise)", async function () {
      const { election, agent } = await loadFixture(inscriptionsOuvertes);
      await expect(election.connect(agent).fermerInscriptions()).to.be.revertedWithCustomError(
        election,
        "NonAutorise",
      );
    });

    it("refuse de fermer des inscriptions qui ne sont pas ouvertes (MauvaiseEtape)", async function () {
      const { election } = await loadFixture(electionCreee);
      await expect(election.fermerInscriptions()).to.be.revertedWithCustomError(election, "MauvaiseEtape");
    });
  });

  describe("validerListe : 2 responsables sur 3 ouvrent le vote", function () {
    it("une seule validation ne suffit pas, et on ne valide pas deux fois (DejaFait)", async function () {
      const { election, r1 } = await loadFixture(listeFermee);
      await expect(election.connect(r1).validerListe()).to.emit(election, "ListeValidee").withArgs(r1.address);
      expect(await election.nombreValidations()).to.equal(1n);
      expect(await election.aValide(r1.address)).to.equal(true);
      expect(await election.etape()).to.equal(ETAPE.Validation);

      await expect(election.connect(r1).validerListe()).to.be.revertedWithCustomError(election, "DejaFait");
    });

    it("la 2e validation ouvre le vote automatiquement", async function () {
      const { election, r1, r3 } = await loadFixture(listeFermee);
      await election.connect(r1).validerListe();
      await expect(election.connect(r3).validerListe()).to.emit(election, "EtapeChangee").withArgs(ETAPE.Vote);
      expect(await election.etape()).to.equal(ETAPE.Vote);
      expect(await election.nombreValidations()).to.equal(2n);
    });

    it("le 3e responsable arrive trop tard (MauvaiseEtape)", async function () {
      const { election, r1, r2, r3 } = await loadFixture(listeFermee);
      await election.connect(r1).validerListe();
      await election.connect(r2).validerListe();
      await expect(election.connect(r3).validerListe()).to.be.revertedWithCustomError(election, "MauvaiseEtape");
    });

    it("refuse quelqu'un qui n'est pas responsable (NonAutorise)", async function () {
      const { election, admin, agent, s1 } = await loadFixture(listeFermee);
      for (const compte of [admin, agent, s1]) {
        await expect(election.connect(compte).validerListe()).to.be.revertedWithCustomError(
          election,
          "NonAutorise",
        );
      }
    });

    it("refuse de valider avant la fermeture des inscriptions (MauvaiseEtape)", async function () {
      const { election, r1 } = await loadFixture(inscriptionsOuvertes);
      await expect(election.connect(r1).validerListe()).to.be.revertedWithCustomError(election, "MauvaiseEtape");
    });
  });

  describe("Coût", function () {
    it("mesure le gaz de chaque action de l'étape", async function () {
      const c = await loadFixture(electionCreee);
      const gaz = async (envoi) => (await (await envoi).wait()).gasUsed;

      const cle = await gaz(c.election.connect(c.s1).publierCle(c.cles[0], PREUVE_VIDE));
      await c.election.connect(c.s2).publierCle(c.cles[1], PREUVE_VIDE);
      await c.election.connect(c.s3).publierCle(c.cles[2], PREUVE_VIDE);
      const ouverture = await gaz(c.election.ouvrirInscriptions());
      const [f1, f2] = feuillesExemple();
      const premiere = await gaz(c.election.connect(c.agent).inscrire(f1));
      const suivante = await gaz(c.election.connect(c.agent).inscrire(f2));
      const fermeture = await gaz(c.election.fermerInscriptions());
      const validation = await gaz(c.election.connect(c.r1).validerListe());

      console.log(
        `      clé : ${cle} · ouverture (calcul de PK) : ${ouverture} · 1re inscription : ${premiere}` +
          ` · inscription suivante : ${suivante} · fermeture : ${fermeture} · validation : ${validation}`,
      );
      expect(suivante).to.be.lessThan(1_000_000n);
    });
  });
});
