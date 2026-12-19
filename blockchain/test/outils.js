// Outils communs aux tests des contrats Election et ElectionFactory.
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

const JOUR = 24 * 60 * 60;
const CANDIDATS_TETOUAN = ["Yassine A.", "Salma T.", "Omar B.", "Nadia K."];
const ETAPE = { Creation: 0n, Inscriptions: 1n, Validation: 2n, Vote: 3n, Depouillement: 4n, Resultat: 5n };

// Les faux vérificateurs ne regardent pas la preuve : des zéros suffisent.
const PREUVE_VIDE = { a: [0n, 0n], b: [[0n, 0n], [0n, 0n]], c: [0n, 0n] };

// Déploie Poseidon, les deux faux vérificateurs et la Factory, comme le fera le script de l'étape 7.
async function deployerVotons() {
  const [admin, agent, r1, r2, r3, s1, s2, s3, autre] = await ethers.getSigners();

  // PoseidonT3 est une bibliothèque « publique » : on la déploie une fois, puis on la relie.
  const poseidon = await ethers.deployContract("PoseidonT3");
  const bibliotheques = { PoseidonT3: await poseidon.getAddress() };

  const fauxVote = await ethers.deployContract("FauxVerificateurVote");
  const fauxDechiffrement = await ethers.deployContract("FauxVerificateurDechiffrement");
  const factory = await ethers.deployContract("ElectionFactory", [fauxVote, fauxDechiffrement], {
    libraries: bibliotheques,
  });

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

  return {
    factory, fauxVote, fauxDechiffrement, bibliotheques, tetouan, maintenant,
    admin, agent, r1, r2, r3, s1, s2, s3, autre,
  };
}

// Crée l'élection et renvoie le contrat Election correspondant
async function creer(factory, parametres, signataire) {
  const appelant = signataire ? factory.connect(signataire) : factory;
  const adresse = await appelant.creerElection.staticCall(parametres);
  await (await appelant.creerElection(parametres)).wait();
  return ethers.getContractAt("Election", adresse);
}

module.exports = { JOUR, CANDIDATS_TETOUAN, ETAPE, PREUVE_VIDE, deployerVotons, creer };
