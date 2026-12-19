// Étape 3 : créer une élection avec ElectionFactory, et refuser tout paramètre incorrect.
const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture, time } = require("@nomicfoundation/hardhat-network-helpers");

const JOUR = 24 * 60 * 60;
const CANDIDATS_TETOUAN = ["Yassine A.", "Salma T.", "Omar B.", "Nadia K."];
const ETAPE = { Creation: 0n };

async function deployer() {
  const [admin, agent, r1, r2, r3, s1, s2, s3, autre] = await ethers.getSigners();
  const fauxVote = await ethers.deployContract("FauxVerificateurVote");
  const fauxDechiffrement = await ethers.deployContract("FauxVerificateurDechiffrement");
  const factory = await ethers.deployContract("ElectionFactory", [fauxVote, fauxDechiffrement]);

  const maintenant = await time.latest();
  // Paramètres de la démo de Tétouan, avec 3 scrutateurs
  const tetouan = () => ({
    nom: "Élection du maire de Tétouan",
    candidats: [...CANDIDATS_TETOUAN],
    agent: agent.address,
    responsables: [r1.address, r2.address, r3.address],
    scrutateurs: [s1.address, s2.address, s3.address],
    debutVote: maintenant + JOUR,
    finVote: maintenant + 3 * JOUR,
  });

  return { factory, fauxVote, fauxDechiffrement, tetouan, maintenant, admin, agent, r1, r2, r3, s1, s2, s3, autre };
}

// Crée l'élection et renvoie le contrat Election correspondant
async function creer(factory, parametres, signataire) {
  const appelant = signataire ? factory.connect(signataire) : factory;
  const adresse = await appelant.creerElection.staticCall(parametres);
  await (await appelant.creerElection(parametres)).wait();
  return ethers.getContractAt("Election", adresse);
}

describe("Étape 3 : création d'une élection", function () {
  describe("ElectionFactory", function () {
    it("refuse d'être déployée sans les deux vérificateurs", async function () {
      const { fauxVote } = await loadFixture(deployer);
      const Factory = await ethers.getContractFactory("ElectionFactory");
      await expect(Factory.deploy(fauxVote, ethers.ZeroAddress)).to.be.revertedWithCustomError(
        Factory,
        "ParametresInvalides",
      );
      await expect(Factory.deploy(ethers.ZeroAddress, fauxVote)).to.be.revertedWithCustomError(
        Factory,
        "ParametresInvalides",
      );
    });

    it("garde les adresses des vérificateurs", async function () {
      const { factory, fauxVote, fauxDechiffrement } = await loadFixture(deployer);
      expect(await factory.verificateurVote()).to.equal(await fauxVote.getAddress());
      expect(await factory.verificateurDechiffrement()).to.equal(await fauxDechiffrement.getAddress());
      expect(await factory.nombreElections()).to.equal(0n);
    });

    it("crée l'élection de Tétouan et l'annonce avec ElectionCreee", async function () {
      const { factory, tetouan, admin } = await loadFixture(deployer);
      const p = tetouan();
      const adresse = await factory.creerElection.staticCall(p);

      await expect(factory.creerElection(p))
        .to.emit(factory, "ElectionCreee")
        .withArgs(1n, adresse, admin.address, p.nom);

      expect(await factory.nombreElections()).to.equal(1n);
      expect(await factory.elections(1)).to.equal(adresse);
      expect(await factory.estElection(adresse)).to.equal(true);
    });

    it("numérote les élections à partir de 1 et refuse un numéro inconnu", async function () {
      const { factory, tetouan, autre } = await loadFixture(deployer);
      const e1 = await creer(factory, tetouan());
      const e2 = await creer(factory, { ...tetouan(), nom: "Conseil des étudiants" }, autre);

      expect(await e1.id()).to.equal(1n);
      expect(await e2.id()).to.equal(2n);
      expect(await factory.elections(2)).to.equal(await e2.getAddress());
      expect(await e2.admin()).to.equal(autre.address);

      await expect(factory.elections(0)).to.be.revertedWithCustomError(factory, "ParametresInvalides");
      await expect(factory.elections(3)).to.be.revertedWithCustomError(factory, "ParametresInvalides");
    });

    it("ne reconnaît pas une élection déployée en dehors d'elle", async function () {
      const { factory, fauxVote, fauxDechiffrement, tetouan, admin } = await loadFixture(deployer);
      const intruse = await ethers.deployContract("Election", [
        99,
        admin.address,
        tetouan(),
        fauxVote,
        fauxDechiffrement,
      ]);
      expect(await factory.estElection(await intruse.getAddress())).to.equal(false);
      expect(await factory.estElection(admin.address)).to.equal(false);
    });
  });

  describe("Election : les lectures après la création", function () {
    it("renvoie toutes les informations de l'élection de Tétouan", async function () {
      const { factory, fauxVote, fauxDechiffrement, tetouan, admin, agent, r1, r2, r3, s1, s2, s3 } =
        await loadFixture(deployer);
      const p = tetouan();
      const election = await creer(factory, p);

      expect(await election.id()).to.equal(1n);
      expect(await election.nom()).to.equal("Élection du maire de Tétouan");
      expect(await election.admin()).to.equal(admin.address);
      expect(await election.agent()).to.equal(agent.address);
      expect(await election.candidats()).to.deep.equal([...CANDIDATS_TETOUAN, "Vote blanc"]);
      expect(await election.nbCases()).to.equal(5n);
      expect(await election.responsables()).to.deep.equal([r1.address, r2.address, r3.address]);
      expect(await election.scrutateurs()).to.deep.equal([s1.address, s2.address, s3.address]);
      expect(await election.debutVote()).to.equal(BigInt(p.debutVote));
      expect(await election.finVote()).to.equal(BigInt(p.finVote));
      expect(await election.etape()).to.equal(ETAPE.Creation);
      expect(await election.verificateurVote()).to.equal(await fauxVote.getAddress());
      expect(await election.verificateurDechiffrement()).to.equal(await fauxDechiffrement.getAddress());
    });

    it("accepte la première version avec un seul scrutateur", async function () {
      const { factory, tetouan, s1 } = await loadFixture(deployer);
      const election = await creer(factory, { ...tetouan(), scrutateurs: [s1.address] });
      expect(await election.scrutateurs()).to.deep.equal([s1.address]);
    });

    it("accepte 9 candidats : avec le vote blanc, les 10 cases sont utilisées", async function () {
      const { factory, tetouan } = await loadFixture(deployer);
      const neuf = Array.from({ length: 9 }, (_, i) => `Candidat ${i + 1}`);
      const election = await creer(factory, { ...tetouan(), candidats: neuf });
      expect(await election.nbCases()).to.equal(10n);
      expect((await election.candidats())[9]).to.equal("Vote blanc");
    });

    it("accepte un début de vote déjà passé, tant que la fin est dans le futur", async function () {
      const { factory, tetouan, maintenant } = await loadFixture(deployer);
      const election = await creer(factory, { ...tetouan(), debutVote: maintenant - JOUR });
      expect(await election.debutVote()).to.equal(BigInt(maintenant - JOUR));
    });
  });

  describe("Election : les paramètres refusés avec ParametresInvalides", function () {
    // Chaque cas part des paramètres de Tétouan et en abîme un seul.
    const cas = [
      ["nom vide", (p) => ({ ...p, nom: "" })],
      ["un seul candidat", (p) => ({ ...p, candidats: ["Yassine A."] })],
      ["aucun candidat", (p) => ({ ...p, candidats: [] })],
      ["10 candidats (plus de place pour le vote blanc)", (p) => ({ ...p, candidats: Array.from({ length: 10 }, (_, i) => `C${i}`) })],
      ["un candidat sans nom", (p) => ({ ...p, candidats: ["Yassine A.", ""] })],
      ["un candidat appelé « Vote blanc »", (p) => ({ ...p, candidats: ["Yassine A.", "Vote blanc"] })],
      ["deux candidats avec le même nom", (p) => ({ ...p, candidats: ["Omar B.", "Salma T.", "Omar B."] })],
      ["fin du vote déjà passée", (p, c) => ({ ...p, debutVote: c.maintenant - 2 * JOUR, finVote: c.maintenant - JOUR })],
      ["fin du vote égale au début", (p) => ({ ...p, finVote: p.debutVote })],
      ["fin du vote avant le début", (p) => ({ ...p, finVote: p.debutVote - 1 })],
      ["aucun scrutateur", (p) => ({ ...p, scrutateurs: [] })],
      ["2 scrutateurs", (p) => ({ ...p, scrutateurs: p.scrutateurs.slice(0, 2) })],
      ["4 scrutateurs", (p, c) => ({ ...p, scrutateurs: [...p.scrutateurs, c.autre.address] })],
      ["agent à l'adresse zéro", (p) => ({ ...p, agent: ethers.ZeroAddress })],
      ["responsable à l'adresse zéro", (p) => ({ ...p, responsables: [p.responsables[0], ethers.ZeroAddress, p.responsables[2]] })],
      ["scrutateur à l'adresse zéro", (p) => ({ ...p, scrutateurs: [p.scrutateurs[0], p.scrutateurs[1], ethers.ZeroAddress] })],
      ["l'admin est aussi l'agent", (p, c) => ({ ...p, agent: c.admin.address })],
      ["l'admin est aussi scrutateur", (p, c) => ({ ...p, scrutateurs: [c.admin.address] })],
      ["l'agent est aussi responsable", (p) => ({ ...p, responsables: [p.agent, p.responsables[1], p.responsables[2]] })],
      ["deux fois le même responsable", (p) => ({ ...p, responsables: [p.responsables[0], p.responsables[0], p.responsables[2]] })],
      ["un responsable est aussi scrutateur", (p) => ({ ...p, scrutateurs: [p.responsables[2]] })],
      ["deux fois le même scrutateur", (p) => ({ ...p, scrutateurs: [p.scrutateurs[0], p.scrutateurs[1], p.scrutateurs[0]] })],
    ];

    for (const [nomCas, abimer] of cas) {
      it(`refuse : ${nomCas}`, async function () {
        const contexte = await loadFixture(deployer);
        const { factory, tetouan } = contexte;
        const p = abimer(tetouan(), contexte);
        await expect(factory.creerElection(p)).to.be.revertedWithCustomError(factory, "ParametresInvalides");
        expect(await factory.nombreElections()).to.equal(0n);
      });
    }
  });

  describe("Coût", function () {
    it("mesure le gaz d'une création (Tétouan, 3 scrutateurs)", async function () {
      const { factory, tetouan } = await loadFixture(deployer);
      const recu = await (await factory.creerElection(tetouan())).wait();
      console.log(`      création d'une élection : ${recu.gasUsed} gaz`);
      expect(recu.gasUsed).to.be.lessThan(3_000_000n);
    });
  });
});
