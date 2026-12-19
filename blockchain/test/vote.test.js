// Étape 5 : voter (preuve, nullifier, addition des bulletins chiffrés) et fermer le vote.
const { expect } = require("chai");
const { loadFixture, time } = require("@nomicfoundation/hardhat-network-helpers");
const { ETAPE, PREUVE_VIDE, P, NEUTRE, deployerVotons, creer, outilsCrypto } = require("./outils");

const SK = [123456789n, 987654321n, 555555555n]; // morceaux de clé des 3 scrutateurs
const SK_TOTAL = SK.reduce((a, b) => a + b, 0n); // PK = (sk1 + sk2 + sk3)·G
const CASE_VIDE = [0n, 1n, 0n, 1n]; // total d'une case sans vote : A = B = (0, 1)

// Électeurs de l'exemple : [cnie, secret]
const ELECTEURS = [
  [4702375052605404470n, 20261219n], // Awa, CNIE « AB123456 »
  [4702375052605404471n, 31415926n],
  [4702375052605404472n, 27182818n],
];

// Toutes les étapes précédentes, jusqu'à l'ouverture du vote (date de début atteinte)
async function voteOuvert() {
  const c = await deployerVotons();
  const k = await outilsCrypto();
  const election = await creer(c.factory, c.tetouan());

  const scrutateurs = [c.s1, c.s2, c.s3];
  for (let i = 0; i < 3; i++) await election.connect(scrutateurs[i]).publierCle(k.fois(SK[i], k.G), PREUVE_VIDE);
  await election.ouvrirInscriptions();

  for (const [cnie, secret] of ELECTEURS) await election.connect(c.agent).inscrire(k.hash(k.hash(cnie), k.hash(secret)));
  await election.fermerInscriptions();
  await election.connect(c.r1).validerListe();
  await election.connect(c.r2).validerListe();
  await time.increaseTo(c.tetouan().debutVote);

  const pk = [...(await election.clePublique())];
  const id = await election.id();
  // Le nullifier de l'électeur n° e : Poseidon(secret, idElection) (partie 4)
  const nullifier = (e) => k.hash(ELECTEURS[e][1], id);
  return { ...c, k, election, pk, id, nullifier, relayeur: c.autre };
}

describe("Étape 5 : voter et fermer le vote", function () {
  describe("voter : le relayeur envoie un bulletin chiffré et sa preuve", function () {
    it("avant tout vote, les 10 totaux valent (0, 1) et non (0, 0)", async function () {
      const { election } = await loadFixture(voteOuvert);
      expect(await election.totauxChiffres()).to.deep.equal(Array(10).fill(CASE_VIDE));
      expect(await election.nombreVotes()).to.equal(0n);
    });

    it("accepte un vote, marque le nullifier et l'annonce avec VoteAccepte", async function () {
      const { election, k, pk, nullifier, relayeur } = await loadFixture(voteOuvert);
      const bulletin = k.chiffrer(pk, 0); // Awa vote pour Yassine A.

      await expect(election.connect(relayeur).voter(PREUVE_VIDE, nullifier(0), bulletin))
        .to.emit(election, "VoteAccepte")
        .withArgs(nullifier(0), bulletin);

      expect(await election.nullifierUtilise(nullifier(0))).to.equal(true);
      expect(await election.nullifierUtilise(nullifier(1))).to.equal(false);
      expect(await election.nombreVotes()).to.equal(1n);

      // (0, 1) + bulletin = bulletin pour les 5 cases utilisées ; les cases 5 à 9 restent à (0, 1)
      const totaux = await election.totauxChiffres();
      for (let i = 0; i < 5; i++) expect(totaux[i]).to.deep.equal(bulletin[i]);
      for (let i = 5; i < 10; i++) expect(totaux[i]).to.deep.equal(CASE_VIDE);
    });

    it("prend racine, idElection, nbCases et PK dans sa mémoire, dans l'ordre de la partie 5.1", async function () {
      const { election, fauxVote, k, pk, id, nullifier, relayeur } = await loadFixture(voteOuvert);
      const bulletin = k.chiffrer(pk, 2);
      const attendus = [await election.racine(), id, 5n, nullifier(0), pk[0], pk[1], ...bulletin.flat()];
      expect(attendus.length).to.equal(46);

      await fauxVote.exigerSignaux(attendus);
      await expect(election.connect(relayeur).voter(PREUVE_VIDE, nullifier(0), bulletin)).to.not.be.reverted;
      // Un autre électeur avec le même bulletin : les données publiques changent, le vérificateur dit non
      await expect(election.connect(relayeur).voter(PREUVE_VIDE, nullifier(1), bulletin)).to.be.revertedWithCustomError(
        election,
        "PreuveInvalide",
      );
    });

    it("3 votes additionnés sans être ouverts se déchiffrent en 2 voix pour Yassine A. et 1 pour Salma T.", async function () {
      const { election, k, pk, nullifier, relayeur } = await loadFixture(voteOuvert);
      const choix = [0, 1, 0];
      for (let e = 0; e < 3; e++) {
        await election.connect(relayeur).voter(PREUVE_VIDE, nullifier(e), k.chiffrer(pk, choix[e]));
      }
      expect(await election.nombreVotes()).to.equal(3n);

      const totaux = (await election.totauxChiffres()).map((t) => [...t]);
      expect(k.dechiffrer(totaux, 5, SK_TOTAL)).to.deep.equal([2, 1, 0, 0, 0]);
    });

    it("n'importe qui peut refaire l'addition à partir des événements VoteAccepte (partie 6.6)", async function () {
      const { election, k, pk, nullifier, relayeur } = await loadFixture(voteOuvert);
      for (let e = 0; e < 3; e++) await election.connect(relayeur).voter(PREUVE_VIDE, nullifier(e), k.chiffrer(pk, e));

      const evenements = await election.queryFilter(election.filters.VoteAccepte());
      const recalcul = Array.from({ length: 10 }, () => [NEUTRE, NEUTRE]);
      for (const ev of evenements) {
        const bulletin = ev.args.bulletin;
        for (let i = 0; i < 5; i++) {
          recalcul[i] = [k.plus(recalcul[i][0], [bulletin[i][0], bulletin[i][1]]), k.plus(recalcul[i][1], [bulletin[i][2], bulletin[i][3]])];
        }
      }
      const attendus = recalcul.map(([A, B]) => [A[0], A[1], B[0], B[1]]);
      expect(await election.totauxChiffres()).to.deep.equal(attendus);
    });

    it("refuse de voter deux fois avec le même secret (DoubleVote)", async function () {
      const { election, k, pk, nullifier, relayeur } = await loadFixture(voteOuvert);
      await election.connect(relayeur).voter(PREUVE_VIDE, nullifier(0), k.chiffrer(pk, 0));
      await expect(
        election.connect(relayeur).voter(PREUVE_VIDE, nullifier(0), k.chiffrer(pk, 1)),
      ).to.be.revertedWithCustomError(election, "DoubleVote");
    });

    it("refuse de revoter avec nullifier + p (PreuveInvalide)", async function () {
      const { election, k, pk, nullifier, relayeur } = await loadFixture(voteOuvert);
      await election.connect(relayeur).voter(PREUVE_VIDE, nullifier(0), k.chiffrer(pk, 0));
      await expect(
        election.connect(relayeur).voter(PREUVE_VIDE, nullifier(0) + P, k.chiffrer(pk, 1)),
      ).to.be.revertedWithCustomError(election, "PreuveInvalide");
    });

    it("refuse un nombre du bulletin à partir de p (PreuveInvalide)", async function () {
      const { election, k, pk, nullifier, relayeur } = await loadFixture(voteOuvert);
      const bulletin = k.chiffrer(pk, 0);
      bulletin[7][2] += P; // même une case non utilisée
      await expect(election.connect(relayeur).voter(PREUVE_VIDE, nullifier(0), bulletin)).to.be.revertedWithCustomError(
        election,
        "PreuveInvalide",
      );
    });

    it("refuse une fausse preuve et ne touche à rien (PreuveInvalide)", async function () {
      const { election, fauxVote, k, pk, nullifier, relayeur } = await loadFixture(voteOuvert);
      await fauxVote.choisirReponse(false);
      await expect(
        election.connect(relayeur).voter(PREUVE_VIDE, nullifier(0), k.chiffrer(pk, 0)),
      ).to.be.revertedWithCustomError(election, "PreuveInvalide");
      expect(await election.nombreVotes()).to.equal(0n);
      expect(await election.nullifierUtilise(nullifier(0))).to.equal(false);
    });

    it("refuse avant debutVote, et à partir de finVote (VoteFerme)", async function () {
      const { factory, tetouan, k, relayeur, agent, r1, r2, s1 } = await loadFixture(voteOuvert);
      // Une élection dont le vote commence dans 10 jours
      const debut = (await time.latest()) + 10 * 24 * 3600;
      const p = { ...tetouan(), debutVote: debut, finVote: debut + 3600, scrutateurs: [s1.address] };
      const election = await creer(factory, p);
      await election.connect(s1).publierCle(k.fois(SK[0], k.G), PREUVE_VIDE);
      await election.ouvrirInscriptions();
      await election.connect(agent).inscrire(12345n);
      await election.fermerInscriptions();
      await election.connect(r1).validerListe();
      await election.connect(r2).validerListe();
      const pk = [...(await election.clePublique())];

      await expect(election.connect(relayeur).voter(PREUVE_VIDE, 1n, k.chiffrer(pk, 0))).to.be.revertedWithCustomError(
        election,
        "VoteFerme",
      );
      await time.increaseTo(debut + 3600); // finVote est exclue
      await expect(election.connect(relayeur).voter(PREUVE_VIDE, 1n, k.chiffrer(pk, 0))).to.be.revertedWithCustomError(
        election,
        "VoteFerme",
      );
    });

    it("accepte un vote à la dernière seconde avant finVote", async function () {
      const { election, k, pk, nullifier, relayeur, tetouan } = await loadFixture(voteOuvert);
      await time.setNextBlockTimestamp(tetouan().finVote - 1);
      await expect(election.connect(relayeur).voter(PREUVE_VIDE, nullifier(0), k.chiffrer(pk, 0))).to.not.be.reverted;
    });

    it("refuse de voter avant la validation de la liste (MauvaiseEtape)", async function () {
      const { factory, tetouan, autre: relayeur } = await loadFixture(deployerVotons);
      const k = await outilsCrypto();
      const election = await creer(factory, tetouan());
      await expect(election.connect(relayeur).voter(PREUVE_VIDE, 1n, k.chiffrer(k.G, 0))).to.be.revertedWithCustomError(
        election,
        "MauvaiseEtape",
      );
    });
  });

  describe("fermerVote : arrêter le vote et passer au dépouillement", function () {
    it("l'admin peut fermer avant finVote", async function () {
      const { election } = await loadFixture(voteOuvert);
      await expect(election.fermerVote()).to.emit(election, "EtapeChangee").withArgs(ETAPE.Depouillement);
      expect(await election.etape()).to.equal(ETAPE.Depouillement);
    });

    it("quelqu'un d'autre ne peut pas fermer avant finVote (VoteEncoreOuvert)", async function () {
      const { election, relayeur, agent } = await loadFixture(voteOuvert);
      for (const compte of [relayeur, agent]) {
        await expect(election.connect(compte).fermerVote()).to.be.revertedWithCustomError(election, "VoteEncoreOuvert");
      }
    });

    it("après finVote, n'importe qui peut fermer : le résultat ne dépend pas de l'admin", async function () {
      const { election, relayeur, tetouan } = await loadFixture(voteOuvert);
      await time.increaseTo(tetouan().finVote);
      await expect(election.connect(relayeur).fermerVote()).to.emit(election, "EtapeChangee").withArgs(ETAPE.Depouillement);
    });

    it("un vote fermé ne se rouvre pas : voter ou refermer donne MauvaiseEtape", async function () {
      const { election, k, pk, nullifier, relayeur } = await loadFixture(voteOuvert);
      await election.fermerVote();
      await expect(election.connect(relayeur).voter(PREUVE_VIDE, nullifier(0), k.chiffrer(pk, 0))).to.be.revertedWithCustomError(
        election,
        "MauvaiseEtape",
      );
      await expect(election.fermerVote()).to.be.revertedWithCustomError(election, "MauvaiseEtape");
    });

    it("fermer sans aucun vote laisse les 10 totaux à (0, 1)", async function () {
      const { election } = await loadFixture(voteOuvert);
      await election.fermerVote();
      expect(await election.nombreVotes()).to.equal(0n);
      expect(await election.totauxChiffres()).to.deep.equal(Array(10).fill(CASE_VIDE));
    });

    it("refuse de fermer un vote qui n'est pas ouvert (MauvaiseEtape)", async function () {
      const { factory, tetouan } = await loadFixture(deployerVotons);
      const election = await creer(factory, tetouan());
      await expect(election.fermerVote()).to.be.revertedWithCustomError(election, "MauvaiseEtape");
    });
  });

  describe("Coût", function () {
    it("mesure le gaz d'un vote (5 cases, puis 10 cases)", async function () {
      const { election, k, pk, nullifier, relayeur } = await loadFixture(voteOuvert);
      const gaz = async (envoi) => (await (await envoi).wait()).gasUsed;
      const premier = await gaz(election.connect(relayeur).voter(PREUVE_VIDE, nullifier(0), k.chiffrer(pk, 0)));
      const suivant = await gaz(election.connect(relayeur).voter(PREUVE_VIDE, nullifier(1), k.chiffrer(pk, 1)));

      // Élection à 9 candidats : les 10 cases sont additionnées
      const c = await deployerVotons();
      const neuf = Array.from({ length: 9 }, (_, i) => `Candidat ${i + 1}`);
      const grande = await creer(c.factory, { ...c.tetouan(), candidats: neuf, scrutateurs: [c.s1.address] });
      await grande.connect(c.s1).publierCle(k.fois(SK[0], k.G), PREUVE_VIDE);
      await grande.ouvrirInscriptions();
      await grande.connect(c.agent).inscrire(12345n);
      await grande.fermerInscriptions();
      await grande.connect(c.r1).validerListe();
      await grande.connect(c.r2).validerListe();
      await time.increaseTo(c.tetouan().debutVote);
      const pk1 = [...(await grande.clePublique())];
      await grande.connect(c.autre).voter(PREUVE_VIDE, 1n, k.chiffrer(pk1, 0));
      const dix = await gaz(grande.connect(c.autre).voter(PREUVE_VIDE, 2n, k.chiffrer(pk1, 8)));

      console.log(`      1er vote (5 cases) : ${premier} · vote suivant (5 cases) : ${suivant} · vote suivant (10 cases) : ${dix}`);
      console.log("      (sans le vrai vérificateur de Michel : son coût sera mesuré à l'étape 8)");
      expect(dix).to.be.lessThan(1_000_000n);
    });
  });
});
