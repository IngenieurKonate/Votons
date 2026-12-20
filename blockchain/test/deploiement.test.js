// Étape 7 : le script de déploiement et les fichiers livrés dans shared/contracts/.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { expect } = require("chai");
const { ethers } = require("hardhat");
const { deployer } = require("../scripts/deployer");
const { PREUVE_VIDE } = require("./outils");

const ERREURS = [
  "NonAutorise", "MauvaiseEtape", "VoteFerme", "VoteEncoreOuvert", "DoubleVote", "PreuveInvalide", "DejaFait",
  "DejaInscrit", "ListePleine", "ClesManquantes", "PartsManquantes", "ResultatFaux", "ParametresInvalides",
];
const silence = () => {};

describe("Étape 7 : déploiement et livraison dans shared/contracts", function () {
  let dossier;
  beforeEach(function () {
    // Un dossier temporaire : les tests ne touchent jamais au vrai shared/contracts
    dossier = fs.mkdtempSync(path.join(os.tmpdir(), "votons-"));
  });
  afterEach(function () {
    fs.rmSync(dossier, { recursive: true, force: true });
  });

  const lire = (nom) => JSON.parse(fs.readFileSync(path.join(dossier, nom), "utf8"));

  it("écrit adresses.json au format de la partie 9 : réseau, adresse de la Factory, bloc", async function () {
    const { factory, entree } = await deployer({ dossier, journal: silence });
    const adresses = lire("adresses.json");

    expect(Object.keys(adresses)).to.deep.equal(["31337"]);
    expect(adresses["31337"]).to.deep.equal(entree);
    expect(adresses["31337"].reseau).to.equal("local");
    expect(adresses["31337"].ElectionFactory).to.equal(await factory.getAddress());
    expect(adresses["31337"].bloc).to.be.a("number");
    // Le bloc indiqué est bien celui où la Factory a été créée
    expect(await ethers.provider.getCode(entree.ElectionFactory, entree.bloc - 1)).to.equal("0x");
    expect(await ethers.provider.getCode(entree.ElectionFactory, entree.bloc)).to.not.equal("0x");
  });

  it("garde l'entrée des autres réseaux (Sepolia) quand il redéploie en local", async function () {
    const sepolia = { reseau: "sepolia", ElectionFactory: "0x1111111111111111111111111111111111111111", bloc: 7 };
    fs.writeFileSync(path.join(dossier, "adresses.json"), JSON.stringify({ 11155111: sepolia }));
    await deployer({ dossier, journal: silence });
    const adresses = lire("adresses.json");
    expect(adresses["11155111"]).to.deep.equal(sepolia);
    expect(adresses["31337"].reseau).to.equal("local");
  });

  it("livre les ABI : toutes les fonctions et les 13 erreurs du contrat d'interface", async function () {
    await deployer({ dossier, journal: silence });
    const factory = lire("ElectionFactory.json").abi;
    const election = lire("Election.json").abi;
    const noms = (abi, type) => abi.filter((e) => e.type === type).map((e) => e.name);

    expect(noms(factory, "function")).to.include.members(["creerElection", "nombreElections", "elections", "estElection"]);
    expect(noms(factory, "event")).to.deep.equal(["ElectionCreee"]);
    expect(noms(election, "function")).to.include.members([
      "publierCle", "ouvrirInscriptions", "inscrire", "fermerInscriptions", "validerListe", "voter", "fermerVote",
      "deposerPart", "publierResultat", "id", "nom", "admin", "agent", "candidats", "responsables", "scrutateurs",
      "nbCases", "debutVote", "finVote", "etape", "racine", "nombreInscrits", "feuilles", "nombreValidations",
      "aValide", "clePublique", "clePubliqueDe", "nullifierUtilise", "nombreVotes", "totauxChiffres", "aDeposePart",
      "totauxDechiffres", "resultat",
    ]);
    expect(noms(election, "event")).to.have.members([
      "EtapeChangee", "ClePubliee", "ElecteurInscrit", "ListeValidee", "VoteAccepte", "PartDeposee", "ResultatPublie",
    ]);
    expect(noms(factory, "error")).to.have.members(ERREURS);
    // Election contient aussi 2 erreurs internes de ses bibliothèques, qui ne peuvent pas arriver :
    // ArbrePlein (ListePleine est contrôlée avant) et PointInvalide (seulement avec un point hors de
    // la courbe ; les clés sont contrôlées, les bulletins et les parts sont garantis par les preuves).
    expect(noms(election, "error")).to.have.members([...ERREURS, "ArbrePlein", "PointInvalide"]);
  });

  it("la Factory déployée fonctionne avec les ABI livrées : on crée une élection et on la lit", async function () {
    // Faux vérificateurs : ce test donne une preuve vide (les vraies preuves sont dans tests_complets/)
    const { entree } = await deployer({ dossier, journal: silence, fauxForces: true });
    const [admin, agent, r1, r2, r3, s1] = await ethers.getSigners();
    const factory = new ethers.Contract(entree.ElectionFactory, lire("ElectionFactory.json").abi, admin);

    const maintenant = (await ethers.provider.getBlock("latest")).timestamp;
    const p = {
      nom: "Essai après déploiement",
      candidats: ["Yassine A.", "Salma T."],
      agent: agent.address,
      responsables: [r1.address, r2.address, r3.address],
      scrutateurs: [s1.address],
      debutVote: maintenant + 60,
      finVote: maintenant + 3600,
    };
    await (await factory.creerElection(p)).wait();
    const election = new ethers.Contract(await factory.elections(1), lire("Election.json").abi, admin);
    expect(await election.candidats()).to.deep.equal(["Yassine A.", "Salma T.", "Vote blanc"]);
    expect(await factory.estElection(await election.getAddress())).to.equal(true);

    // La bibliothèque Poseidon est bien reliée : une clé, puis une inscription, passent
    await election.connect(s1).publierCle(
      [
        5299619240641551281634865583518297030282874472190772894086521144482721001553n,
        16950150798460657717958625567821834550301663161624707787222815936182638968203n,
      ], // G lui-même, la clé de sk = 1
      PREUVE_VIDE,
    );
    await election.ouvrirInscriptions();
    await (await election.connect(agent).inscrire(12345n)).wait();
    expect(await election.nombreInscrits()).to.equal(1n);
  });

  it("prend les vrais vérificateurs quand ils sont dans blockchain/contracts/", async function () {
    const lignes = [];
    const { faux } = await deployer({ dossier, journal: (t) => lignes.push(t), fauxAutorises: false });
    expect(faux).to.equal(false);
    expect(lignes.join("\n")).to.include("VoteVerifier").and.not.include("(faux, réseau local)");
  });

  it("en local sans les vrais vérificateurs, il prend les faux et le dit", async function () {
    const lignes = [];
    const { faux } = await deployer({ dossier, journal: (t) => lignes.push(t), vrais: ["Absent1", "Absent2"] });
    expect(faux).to.equal(true);
    expect(lignes.join("\n")).to.include("(faux, réseau local)");
  });

  it("refuse de déployer de faux vérificateurs quand ils ne sont pas permis", async function () {
    let erreur;
    try {
      await deployer({ dossier, journal: silence, fauxAutorises: false, vrais: ["Absent1", "Absent2"] });
    } catch (e) {
      erreur = e;
    }
    expect(erreur?.message).to.include("VoteVerifier.sol et DecryptVerifier.sol manquent");
    expect(fs.existsSync(path.join(dossier, "adresses.json"))).to.equal(false);
  });

  it("l'essai à blanc n'écrit aucun fichier", async function () {
    await deployer({ dossier, ecrire: false, journal: silence });
    expect(fs.readdirSync(dossier)).to.deep.equal([]);
  });
});
