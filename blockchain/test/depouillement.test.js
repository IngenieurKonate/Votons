// Étape 6 : dépouillement. Parts des scrutateurs, totaux déchiffrés et résultat vérifié par le contrat.
const { expect } = require("chai");
const { loadFixture, time } = require("@nomicfoundation/hardhat-network-helpers");
const { ETAPE, PREUVE_VIDE, P, SK, NEUTRE, CANDIDATS_TETOUAN, deployerVotons, creer, outilsCrypto, voteOuvert } = require("./outils");

const VOIX_TETOUAN = [2n, 1n, 0n, 0n, 0n]; // 2 voix pour Yassine A., 1 pour Salma T.

// Vote ouvert, 3 votes (Yassine, Salma, Yassine), puis fermeture par l'admin
async function voteFerme() {
  const c = await voteOuvert();
  const choix = [0, 1, 0];
  for (let e = 0; e < 3; e++) await c.election.connect(c.relayeur).voter(PREUVE_VIDE, c.nullifier(e), c.k.chiffrer(c.pk, choix[e]));
  await c.election.fermerVote();

  // Ce que calcule le scrutateur n° s sur son ordinateur : D[i] = sk_s · A[i], pour les 10 cases
  const totauxA = async () => (await c.election.totauxChiffres()).map((t) => [t[0], t[1]]);
  const partsDe = async (s) => (await totauxA()).map((A) => c.k.fois(SK[s], A));
  return { ...c, totauxA, partsDe };
}

// Les 3 scrutateurs ont déposé leurs parts
async function partsDeposees() {
  const c = await voteFerme();
  for (let s = 0; s < 3; s++) await c.election.connect(c.scrutateurs[s]).deposerPart(await c.partsDe(s), PREUVE_VIDE);
  return c;
}

describe("Étape 6 : dépouillement et résultat", function () {
  describe("deposerPart : chaque scrutateur donne sa part de déchiffrement", function () {
    it("enregistre la part et l'annonce avec PartDeposee", async function () {
      const { election, s1, s2, partsDe } = await loadFixture(voteFerme);
      const parts = await partsDe(0);
      await expect(election.connect(s1).deposerPart(parts, PREUVE_VIDE))
        .to.emit(election, "PartDeposee")
        .withArgs(s1.address, parts);
      expect(await election.aDeposePart(s1.address)).to.equal(true);
      expect(await election.aDeposePart(s2.address)).to.equal(false);
    });

    it("donne au vérificateur la clé du scrutateur, les totaux A et ses parts (partie 5.2)", async function () {
      const { election, fauxDechiffrement, s2, partsDe, totauxA } = await loadFixture(voteFerme);
      const pk2 = [...(await election.clePubliqueDe(s2.address))];
      const parts = await partsDe(1);
      await fauxDechiffrement.exigerSignaux([...pk2, ...(await totauxA()).flat(), ...parts.flat()]);

      // Des parts calculées avec une autre clé ne correspondent pas : le vérificateur dit non
      await expect(election.connect(s2).deposerPart(await partsDe(0), PREUVE_VIDE)).to.be.revertedWithCustomError(
        election,
        "PreuveInvalide",
      );
      await expect(election.connect(s2).deposerPart(parts, PREUVE_VIDE)).to.not.be.reverted;
    });

    it("refuse une fausse part (PreuveInvalide)", async function () {
      const { election, fauxDechiffrement, s1, partsDe } = await loadFixture(voteFerme);
      await fauxDechiffrement.choisirReponse(false);
      await expect(election.connect(s1).deposerPart(await partsDe(0), PREUVE_VIDE)).to.be.revertedWithCustomError(
        election,
        "PreuveInvalide",
      );
    });

    it("refuse un nombre à partir de p (PreuveInvalide)", async function () {
      const { election, s1, partsDe } = await loadFixture(voteFerme);
      const parts = await partsDe(0);
      parts[3][1] += P;
      await expect(election.connect(s1).deposerPart(parts, PREUVE_VIDE)).to.be.revertedWithCustomError(
        election,
        "PreuveInvalide",
      );
    });

    it("refuse quelqu'un qui n'est pas scrutateur (NonAutorise)", async function () {
      const { election, admin, relayeur, partsDe } = await loadFixture(voteFerme);
      const parts = await partsDe(0);
      for (const compte of [admin, relayeur]) {
        await expect(election.connect(compte).deposerPart(parts, PREUVE_VIDE)).to.be.revertedWithCustomError(
          election,
          "NonAutorise",
        );
      }
    });

    it("refuse une deuxième part du même scrutateur (DejaFait)", async function () {
      const { election, s1, partsDe } = await loadFixture(voteFerme);
      const parts = await partsDe(0);
      await election.connect(s1).deposerPart(parts, PREUVE_VIDE);
      await expect(election.connect(s1).deposerPart(parts, PREUVE_VIDE)).to.be.revertedWithCustomError(election, "DejaFait");
    });

    it("refuse une part pendant le vote (MauvaiseEtape)", async function () {
      const { election, s1 } = await loadFixture(voteOuvert);
      const parts = Array(10).fill(NEUTRE);
      await expect(election.connect(s1).deposerPart(parts, PREUVE_VIDE)).to.be.revertedWithCustomError(
        election,
        "MauvaiseEtape",
      );
    });
  });

  describe("totauxDechiffres : les points t·G, une fois toutes les parts déposées", function () {
    it("refuse tant qu'une part manque (PartsManquantes)", async function () {
      const { election, scrutateurs, partsDe } = await loadFixture(voteFerme);
      await expect(election.totauxDechiffres()).to.be.revertedWithCustomError(election, "PartsManquantes");
      await election.connect(scrutateurs[0]).deposerPart(await partsDe(0), PREUVE_VIDE);
      await election.connect(scrutateurs[1]).deposerPart(await partsDe(1), PREUVE_VIDE);
      await expect(election.totauxDechiffres()).to.be.revertedWithCustomError(election, "PartsManquantes");
    });

    it("donne 2·G, 1·G puis (0, 1) : 2 voix, 1 voix, puis aucune", async function () {
      const { election, k } = await loadFixture(partsDeposees);
      const totaux = await election.totauxDechiffres();
      const attendus = [k.fois(2n, k.G), k.fois(1n, k.G), ...Array(8).fill(NEUTRE)];
      expect(totaux).to.deep.equal(attendus);
    });
  });

  describe("publierResultat : n'importe qui propose les voix, le contrat vérifie", function () {
    it("accepte le bon résultat, passe à Resultat et l'annonce avec ResultatPublie", async function () {
      const { election, relayeur } = await loadFixture(partsDeposees);
      expect(await election.resultat()).to.deep.equal([]);

      await expect(election.connect(relayeur).publierResultat(VOIX_TETOUAN))
        .to.emit(election, "ResultatPublie")
        .withArgs(VOIX_TETOUAN)
        .and.to.emit(election, "EtapeChangee")
        .withArgs(ETAPE.Resultat);

      expect(await election.resultat()).to.deep.equal(VOIX_TETOUAN);
      expect(await election.etape()).to.equal(ETAPE.Resultat);
    });

    it("refuse tant qu'une part manque (PartsManquantes)", async function () {
      const { election, scrutateurs, partsDe } = await loadFixture(voteFerme);
      await election.connect(scrutateurs[0]).deposerPart(await partsDe(0), PREUVE_VIDE);
      await expect(election.publierResultat(VOIX_TETOUAN)).to.be.revertedWithCustomError(election, "PartsManquantes");
    });

    const fauxResultats = [
      ["voix échangées entre deux candidats (même total)", [1n, 2n, 0n, 0n, 0n]],
      ["une voix en trop", [2n, 1n, 0n, 0n, 1n]],
      ["une voix en moins", [2n, 0n, 0n, 0n, 0n]],
      ["4 nombres au lieu de 5", [2n, 1n, 0n, 0n]],
      ["6 nombres au lieu de 5", [2n, 1n, 0n, 0n, 0n, 0n]],
      ["un nombre géant (piège du dépassement)", [2n ** 256n - 1n, 1n, 0n, 0n, 0n]],
    ];
    for (const [nomCas, voix] of fauxResultats) {
      it(`refuse un faux résultat : ${nomCas} (ResultatFaux)`, async function () {
        const { election } = await loadFixture(partsDeposees);
        await expect(election.publierResultat(voix)).to.be.revertedWithCustomError(election, "ResultatFaux");
        expect(await election.etape()).to.equal(ETAPE.Depouillement);
      });
    }

    it("une fois publié, plus rien ne bouge (MauvaiseEtape)", async function () {
      const { election, s1, partsDe } = await loadFixture(partsDeposees);
      await election.publierResultat(VOIX_TETOUAN);
      await expect(election.publierResultat(VOIX_TETOUAN)).to.be.revertedWithCustomError(election, "MauvaiseEtape");
      await expect(election.connect(s1).deposerPart(await partsDe(0), PREUVE_VIDE)).to.be.revertedWithCustomError(
        election,
        "MauvaiseEtape",
      );
    });

    it("refuse de publier pendant le vote (MauvaiseEtape)", async function () {
      const { election } = await loadFixture(voteOuvert);
      await expect(election.publierResultat(VOIX_TETOUAN)).to.be.revertedWithCustomError(election, "MauvaiseEtape");
    });

    it("sans aucun vote, le résultat est 0 partout", async function () {
      const { election, scrutateurs } = await loadFixture(voteOuvert);
      await election.fermerVote();
      // Les totaux A valent (0, 1), donc chaque part vaut sk·(0, 1) = (0, 1)
      for (const s of scrutateurs) await election.connect(s).deposerPart(Array(10).fill(NEUTRE), PREUVE_VIDE);
      await election.publierResultat([0n, 0n, 0n, 0n, 0n]);
      expect(await election.resultat()).to.deep.equal([0n, 0n, 0n, 0n, 0n]);
    });
  });

  describe("Le parcours complet de Tétouan, de la création au résultat", function () {
    it("passe par les 6 étapes dans l'ordre, avec 1 seul scrutateur (première version)", async function () {
      const { factory, tetouan, agent, r1, r3, s1, autre: relayeur } = await loadFixture(deployerVotons);
      const k = await outilsCrypto();
      const sk = 424242n;
      const election = await creer(factory, { ...tetouan(), scrutateurs: [s1.address] });
      const id = await election.id();

      // Creation : le scrutateur publie sa clé, l'admin ouvre les inscriptions
      await election.connect(s1).publierCle(k.fois(sk, k.G), PREUVE_VIDE);
      await election.ouvrirInscriptions();
      // Inscriptions : 4 électeurs, puis fermeture
      const secrets = [11n, 22n, 33n, 44n];
      for (let e = 0; e < 4; e++) await election.connect(agent).inscrire(k.hash(k.hash(1000n + BigInt(e)), k.hash(secrets[e])));
      await election.fermerInscriptions();
      // Validation : 2 responsables sur 3
      await election.connect(r1).validerListe();
      await election.connect(r3).validerListe();
      // Vote : Nadia K., Nadia K., vote blanc, Omar B.
      await time.increaseTo(tetouan().debutVote);
      const pk = [...(await election.clePublique())];
      const choix = [3, 3, 4, 2];
      for (let e = 0; e < 4; e++) await election.connect(relayeur).voter(PREUVE_VIDE, k.hash(secrets[e], id), k.chiffrer(pk, choix[e]));
      await time.increaseTo(tetouan().finVote);
      await election.connect(relayeur).fermerVote(); // après finVote, n'importe qui
      // Depouillement : la part du scrutateur, puis la recherche de t hors chaîne
      const totauxA = (await election.totauxChiffres()).map((t) => [t[0], t[1]]);
      await election.connect(s1).deposerPart(totauxA.map((A) => k.fois(sk, A)), PREUVE_VIDE);
      const totaux = await election.totauxDechiffres();
      const voix = totaux.slice(0, 5).map(([x, y]) => {
        let t = 0n;
        while (k.fois(t, k.G).some((c, i) => c !== [x, y][i])) t++;
        return t;
      });
      expect(voix).to.deep.equal([0n, 0n, 1n, 2n, 1n]);
      await election.connect(relayeur).publierResultat(voix);

      // Les 5 changements d'étape, dans l'ordre
      const etapes = (await election.queryFilter(election.filters.EtapeChangee())).map((e) => e.args.etape);
      expect(etapes).to.deep.equal([ETAPE.Inscriptions, ETAPE.Validation, ETAPE.Vote, ETAPE.Depouillement, ETAPE.Resultat]);
      const gagnant = (await election.candidats())[3];
      expect(gagnant).to.equal(CANDIDATS_TETOUAN[3]); // Nadia K.
    });
  });

  describe("Coût", function () {
    it("mesure le gaz des parts et de la publication du résultat", async function () {
      const { election, scrutateurs, partsDe } = await loadFixture(voteFerme);
      const gaz = async (envoi) => (await (await envoi).wait()).gasUsed;
      const premiere = await gaz(election.connect(scrutateurs[0]).deposerPart(await partsDe(0), PREUVE_VIDE));
      const suivante = await gaz(election.connect(scrutateurs[1]).deposerPart(await partsDe(1), PREUVE_VIDE));
      await election.connect(scrutateurs[2]).deposerPart(await partsDe(2), PREUVE_VIDE);
      const publication = await gaz(election.publierResultat(VOIX_TETOUAN));
      console.log(`      1re part : ${premiere} · part suivante : ${suivante} · publication du résultat : ${publication}`);
      expect(publication).to.be.lessThan(1_000_000n);
    });
  });
});
