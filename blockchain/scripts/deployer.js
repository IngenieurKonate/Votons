// Déploie Votons et livre à l'application et au relayeur ce dont ils ont besoin (partie 9) :
//   shared/contracts/adresses.json         adresse de la Factory et bloc de déploiement, par réseau
//   shared/contracts/ElectionFactory.json  ABI de la Factory
//   shared/contracts/Election.json         ABI d'une élection
//
// En local (depuis blockchain/) :
//   terminal 1 : npx hardhat node
//   terminal 2 : npx hardhat run scripts/deployer.js --network localhost
// Sur Sepolia (blockchain/.env rempli, vérificateurs de Michel présents) :
//   npx hardhat run scripts/deployer.js --network sepolia
const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

const DOSSIER_PARTAGE = path.join(__dirname, "../../shared/contracts");
const NOMS_RESEAUX = { 31337: "local", 11155111: "sepolia" };

// Les vérificateurs de Michel, une fois copiés dans blockchain/contracts/ (partie 5.3)
const VRAIS_VERIFICATEURS = ["VoteVerifier", "DecryptVerifier"];

// Faux vérificateurs pour le réseau local : quand les vrais manquent, ou quand un test le demande
// (`fauxForces`), parce qu'il n'a pas de vraie preuve à donner
async function choisirVerificateurs(local, fauxAutorises, fauxForces, vrais) {
  if (local && fauxForces) return { noms: ["FauxVerificateurVote", "FauxVerificateurDechiffrement"], faux: true };
  const disponibles = await Promise.all(vrais.map((nom) => hre.artifacts.artifactExists(nom)));
  if (disponibles.every(Boolean)) return { noms: vrais, faux: false };
  if (local && fauxAutorises) return { noms: ["FauxVerificateurVote", "FauxVerificateurDechiffrement"], faux: true };
  throw new Error(
    "VoteVerifier.sol et DecryptVerifier.sol manquent dans blockchain/contracts/. " +
      "Les faux vérificateurs ne sont jamais déployés en dehors du réseau local.",
  );
}

/**
 * Déploie PoseidonT3, les deux vérificateurs et ElectionFactory, puis écrit les fichiers partagés.
 * @param {object} options
 * @param {string} [options.dossier] où écrire les fichiers (shared/contracts par défaut)
 * @param {boolean} [options.ecrire] false pour un essai à blanc
 * @param {boolean} [options.fauxAutorises] faux vérificateurs permis en local (vrai par défaut)
 * @param {boolean} [options.fauxForces] faux vérificateurs même si les vrais existent (réseau local, tests)
 * @param {string[]} [options.vrais] noms des vrais vérificateurs (les tests peuvent en donner d'absents)
 * @param {(texte: string) => void} [options.journal]
 */
async function deployer({
  dossier = DOSSIER_PARTAGE,
  ecrire = true,
  fauxAutorises = true,
  fauxForces = false,
  vrais = VRAIS_VERIFICATEURS,
  journal = console.log,
} = {}) {
  const { ethers } = hre;
  const chainId = Number((await ethers.provider.getNetwork()).chainId);
  const local = chainId === 31337;
  const confirmations = local ? 1 : 2; // sur Sepolia, on attend un bloc de plus
  const [deployeur] = await ethers.getSigners();
  journal(`Réseau ${hre.network.name} (${chainId}), compte ${deployeur.address}`);

  const attendre = async (contrat) => {
    await contrat.deploymentTransaction().wait(confirmations);
    return contrat;
  };

  // On choisit les vérificateurs avant tout envoi : s'ils manquent, on s'arrête sans rien payer
  const { noms, faux } = await choisirVerificateurs(local, fauxAutorises, fauxForces, vrais);

  // 1. Poseidon d'abord : c'est une bibliothèque publique, à relier à la Factory
  const poseidon = await attendre(await ethers.deployContract("PoseidonT3"));
  journal(`${"PoseidonT3".padEnd(29)} ${await poseidon.getAddress()}`);

  // 2. Les deux vérificateurs
  const verificateurVote = await attendre(await ethers.deployContract(noms[0]));
  const verificateurDechiffrement = await attendre(await ethers.deployContract(noms[1]));
  journal(`${noms[0].padEnd(29)} ${await verificateurVote.getAddress()}${faux ? "  (faux, réseau local)" : ""}`);
  journal(`${noms[1].padEnd(29)} ${await verificateurDechiffrement.getAddress()}${faux ? "  (faux, réseau local)" : ""}`);

  // 3. La Factory, reliée à Poseidon, avec les deux vérificateurs
  const factory = await ethers.deployContract("ElectionFactory", [verificateurVote, verificateurDechiffrement], {
    libraries: { PoseidonT3: await poseidon.getAddress() },
  });
  const recu = await factory.deploymentTransaction().wait(confirmations);
  const adresseFactory = await factory.getAddress();
  journal(`${"ElectionFactory".padEnd(29)} ${adresseFactory}  (bloc ${recu.blockNumber})`);

  const entree = { reseau: NOMS_RESEAUX[chainId] ?? hre.network.name, ElectionFactory: adresseFactory, bloc: recu.blockNumber };
  if (ecrire) ecrireFichiers(dossier, chainId, entree, journal);

  return { factory, poseidon, verificateurVote, verificateurDechiffrement, chainId, entree, faux };
}

// Met à jour l'entrée du réseau dans adresses.json sans toucher aux autres, et réécrit les ABI
function ecrireFichiers(dossier, chainId, entree, journal) {
  fs.mkdirSync(dossier, { recursive: true });
  const fichierAdresses = path.join(dossier, "adresses.json");
  const adresses = fs.existsSync(fichierAdresses) ? JSON.parse(fs.readFileSync(fichierAdresses, "utf8")) : {};
  adresses[String(chainId)] = entree;
  fs.writeFileSync(fichierAdresses, JSON.stringify(adresses, null, 2) + "\n");

  for (const nom of ["ElectionFactory", "Election"]) {
    const { abi } = hre.artifacts.readArtifactSync(nom);
    fs.writeFileSync(path.join(dossier, `${nom}.json`), JSON.stringify({ abi }, null, 2) + "\n");
  }
  journal(`Fichiers écrits dans ${path.relative(process.cwd(), dossier) || dossier}`);
}

async function main() {
  if (hre.network.name === "hardhat") {
    // Le réseau « hardhat » disparaît à la fin du script : des adresses écrites ne serviraient à rien
    console.log("Essai à blanc sur le réseau éphémère « hardhat » : aucun fichier écrit.");
    console.log("Pour de vrai : npx hardhat node, puis --network localhost (ou --network sepolia).");
    await deployer({ ecrire: false });
    return;
  }
  await deployer();
}

if (require.main === module) {
  main().catch((erreur) => {
    console.error(erreur.message ?? erreur);
    process.exitCode = 1;
  });
}

module.exports = { deployer, NOMS_RESEAUX };
