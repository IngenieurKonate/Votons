// Prépare l'élection B de la démo : 20 inscrits et 19 votes, il ne reste que le vote d'Awa.
//
//   npm run demo:preparer                        blockchain locale : le script fait tout
//   npm run demo:preparer -- --election 3        reprend l'élection n° 3 là où elle en est
//   ajouter --manuel (local)                     les officiels agissent sur le site, comme sur Sepolia
//
// Sur Sepolia, le script n'a aucune clé privée : les officiels agissent sur le site avec MetaMask.
// On le relance à chaque étape : il crée les secrets et la liste pour l'agent, puis envoie les 19 votes
// par le relayeur. En local, le nœud Hardhat signe à la place des officiels.
//
// Il faut les contrats déployés et le relayeur lancé. Rien n'est jamais fait deux fois.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import dotenv from "dotenv";
import { Contract, getAddress, JsonRpcProvider, JsonRpcSigner, parseEther, toQuantity } from "ethers";
import * as snarkjs from "snarkjs";
import * as C from "../shared/crypto/calculs.mjs";
import * as P from "../shared/crypto/preuves.mjs";
import { ELECTEURS, ELECTION } from "./donnees.mjs";

const ICI = path.dirname(fileURLToPath(import.meta.url));
const COMMUN = path.join(ICI, "../shared");
dotenv.config({ path: path.join(ICI, ".env"), quiet: true });
const RPC_URL = process.env.RPC_URL || "http://127.0.0.1:8545";
const RELAYEUR = (process.env.RELAYEUR || "http://localhost:3001").replace(/\/$/, "");
const SITE = (process.env.SITE || "http://localhost:5173").replace(/\/$/, "");
const LOCAL = 31337;
const CREATION = 0, INSCRIPTIONS = 1, VALIDATION = 2, VOTE = 3;

const { values: options } = parseArgs({ options: { election: { type: "string" }, manuel: { type: "boolean" } } });
const lireJson = (fichier) => JSON.parse(fs.readFileSync(fichier, "utf8"));
const dire = (texte) => console.log(texte);

// Fin normale du script, quand c'est aux officiels d'agir
class Attendre extends Error {}

async function prouver(circuit, entree) {
  const fichier = (type) => path.join(COMMUN, `zk/${circuit}.${type}`);
  const { proof, publicSignals } = await snarkjs.groth16.fullProve(P.versTexte(entree), fichier("wasm"), fichier("zkey"));
  return P.preuvePourContrat(await snarkjs.groth16.exportSolidityCallData(proof, publicSignals));
}

// ---------------------------------------------------------------- réseau et officiels

const provider = new JsonRpcProvider(RPC_URL, undefined, { cacheTimeout: -1 });
let reseau;

// En local, le nœud Hardhat accepte de signer pour n'importe quelle adresse
async function signer(adresse) {
  await provider.send("hardhat_impersonateAccount", [adresse]);
  if ((await provider.getBalance(adresse)) < parseEther("1"))
    await provider.send("hardhat_setBalance", [adresse, toQuantity(parseEther("10"))]);
  return new JsonRpcSigner(provider, adresse);
}

// MetaMask numérote les transactions de chaque compte et ne voit pas que la blockchain locale a redémarré :
// il envoie alors un numéro trop grand, refusé (« Nonce too high »). On fait partir la blockchain de l'heure
// actuelle, en secondes : toujours plus grand que le dernier numéro connu de MetaMask.
async function accorderMetaMask(officiels) {
  for (const adresse of officiels) {
    await signer(adresse); // de l'ETH de test pour tous, même ceux que le script n'utilise pas
    const numero = Math.floor(Date.now() / 1000);
    if ((await provider.getTransactionCount(adresse)) < numero)
      await provider.send("hardhat_setNonce", [adresse, toQuantity(numero)]);
  }
  await provider.send("evm_mine", []); // un nouveau bloc, pour que MetaMask relise
}

const agir = async (contrat, adresse, fonction, ...parametres) =>
  (await contrat.connect(await signer(adresse))[fonction](...parametres)).wait();

async function creerElection(factory) {
  const officiels = process.env.OFFICIELS
    ? process.env.OFFICIELS.split(",").map((a) => getAddress(a.trim()))
    : (await provider.send("eth_accounts", [])).slice(0, 8);
  if (officiels.length !== 8) throw new Error("OFFICIELS doit contenir 8 adresses (voir demo/.env.example)");
  if (process.env.OFFICIELS) await accorderMetaMask(officiels);
  const [admin, agent, ...autres] = officiels;
  const { timestamp } = await provider.getBlock("latest");
  await agir(factory, admin, "creerElection", {
    ...ELECTION,
    agent,
    responsables: autres.slice(0, 3),
    scrutateurs: autres.slice(3),
    debutVote: timestamp,
    finVote: timestamp + 14 * 24 * 3600,
  });
  return Number(await factory.nombreElections());
}

// ---------------------------------------------------------------- fichiers secrets (jamais sur GitHub)

// Même format que les fichiers créés par le site (contrat d'interface, partie 9)
function garder(dossier, nom, election, champ, valeur) {
  fs.mkdirSync(dossier, { recursive: true });
  const contenu = { version: 1, election: election.adresse, idElection: String(election.id), [champ]: String(valeur) };
  fs.writeFileSync(path.join(dossier, nom), JSON.stringify(contenu, null, 2));
}

// Reprend le secret déjà créé pour cette élection, sinon en crée un et le range AVANT de s'en servir
function secretGarde(sousDossier, election, type, champ, creer) {
  const dossier = path.join(election.dossier, sousDossier);
  const nom = `votons-${type}-${election.id}.json`;
  const fichier = path.join(dossier, nom);
  if (!fs.existsSync(fichier) || lireJson(fichier).election !== election.adresse)
    garder(dossier, nom, election, champ, creer());
  return BigInt(lireJson(fichier)[champ]);
}

const chargerElecteurs = (election) =>
  ELECTEURS.map((e) => {
    const secret = secretGarde(`electeurs/${e.nom.toLowerCase()}`, election, "secret", "secret", C.creerSecret);
    const code = C.empreinteSecret(secret);
    return { ...e, secret, code, feuille: C.calculerFeuille(C.encoderCnie(e.cnie), code) };
  });

// ---------------------------------------------------------------- les étapes

async function publierCles(election) {
  const { contrat } = election;
  for (const [i, adresse] of (await contrat.scrutateurs()).entries()) {
    if ((await contrat.clePubliqueDe(adresse))[0] !== 0n) continue;
    const sk = secretGarde(`scrutateur-${i + 1}`, election, "cle", "sk", () => C.creerCleScrutateur().sk);
    const pk = C.clePublique(sk);
    await agir(contrat, adresse, "publierCle", pk, await prouver("decrypt", P.entreeCle({ sk, pk }, C.G)));
    dire(`  scrutateur ${i + 1} : clé publiée`);
  }
  await agir(contrat, await contrat.admin(), "ouvrirInscriptions");
}

async function inscrire(election, electeurs, automatique) {
  const { contrat } = election;
  const inscrites = new Set(await contrat.feuilles());
  const manquants = electeurs.filter((e) => !inscrites.has(e.feuille));
  if (!automatique) {
    const liste = path.join(election.dossier, "liste-pour-l-agent.txt");
    fs.writeFileSync(liste, ["Nom ; CNIE ; Code", ...manquants.map((e) => `${e.nom} ; ${e.cnie} ; ${e.code}`)].join("\n"));
    throw new Attendre(
      manquants.length
        ? `L'agent choisit « Une liste » sur sa page, et charge les ${manquants.length} électeurs de :\n  ${liste}\nPuis l'admin ferme les inscriptions et 2 responsables valident la liste.`
        : "Les 20 électeurs sont inscrits. L'admin ferme les inscriptions, puis 2 responsables valident la liste.",
    );
  }
  if (manquants.length) await agir(contrat, await contrat.agent(), "inscrirePlusieurs", manquants.map((e) => e.feuille));
  dire(`  ${electeurs.length} électeurs inscrits`);
  await agir(contrat, await contrat.admin(), "fermerInscriptions");
}

async function valider({ contrat }) {
  for (const adresse of (await contrat.responsables()).slice(0, 2))
    if (!(await contrat.aValide(adresse))) await agir(contrat, adresse, "validerListe");
  dire("  liste validée par 2 responsables");
}

async function verifierRelayeur() {
  const pret = await fetch(RELAYEUR).then((r) => r.json(), () => null);
  if (pret?.etat !== "pret") throw new Error(`Le relayeur ne répond pas sur ${RELAYEUR} : lancez npm run relayeur`);
}

async function voter({ contrat, id, adresse }, electeurs) {
  const feuilles = [...(await contrat.feuilles())];
  const absents = electeurs.filter((e) => !feuilles.includes(e.feuille)).map((e) => e.nom);
  if (absents.length) throw new Error(`Pas dans la liste figée : ${absents.join(", ")}. Il faut créer une autre élection.`);
  const { timestamp } = await provider.getBlock("latest");
  const debut = Number(await contrat.debutVote());
  if (timestamp < debut) throw new Attendre(`Le vote ouvre le ${new Date(debut * 1000).toLocaleString("fr-FR")}. Relancez après.`);
  await verifierRelayeur();

  const pk = [...(await contrat.clePublique())];
  const nbCases = Number(await contrat.nbCases());
  const votants = electeurs.filter((e) => e.choix !== undefined);
  for (const [i, e] of votants.entries()) {
    if (await contrat.nullifierUtilise(C.calculerNullifier(e.secret, id))) continue;
    const entree = await P.entreeVote({ ...e, idElection: id, feuilles, nbCases, pk, numeroCase: e.choix });
    const corps = { election: adresse, preuve: await prouver("vote", entree), nullifier: entree.nullifier, bulletin: entree.bulletin };
    const reponse = await fetch(`${RELAYEUR}/votes`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: SITE },
      body: JSON.stringify(P.versTexte(corps)),
    });
    if (!reponse.ok) throw new Error(`Vote de ${e.nom} refusé : ${(await reponse.json()).erreur}. Corrigez, puis relancez.`);
    dire(`  vote ${i + 1}/${votants.length} accepté`);
  }
}

// ---------------------------------------------------------------- déroulé

async function preparer() {
  reseau = Number((await provider.getNetwork()).chainId);
  const automatique = reseau === LOCAL && !options.manuel;
  const adresses = lireJson(path.join(COMMUN, "contracts/adresses.json"))[reseau];
  if (!adresses || (await provider.getCode(adresses.ElectionFactory)) === "0x")
    throw new Error(`Aucun contrat déployé sur le réseau ${reseau}. En local : npm run chaine:deployer`);
  const abi = (nom) => lireJson(path.join(COMMUN, `contracts/${nom}.json`)).abi;
  const factory = new Contract(adresses.ElectionFactory, abi("ElectionFactory"), provider);

  if (!options.election && !automatique)
    throw new Error("Créez l'élection sur le site, puis donnez son numéro : npm run demo:preparer -- --election 1");
  const id = options.election ? Number(options.election) : await creerElection(factory);
  if (!(id >= 1 && id <= Number(await factory.nombreElections()))) throw new Error(`L'élection n° ${options.election} n'existe pas`);
  const adresse = await factory.elections(id);
  const contrat = new Contract(adresse, abi("Election"), provider);
  const election = { id, adresse, contrat, dossier: path.join(ICI, `fichiers/reseau-${reseau}-election-${id}`) };
  const lireEtape = async () => Number(await contrat.etape());
  const candidats = (await contrat.candidats()).slice(0, -1);
  if (candidats.join() !== ELECTION.candidats.join())
    throw new Error(`L'élection n° ${id} n'a pas les candidats de la démo, dans l'ordre : ${ELECTION.candidats.join(", ")}`);
  dire(`Élection n° ${id}, réseau ${reseau}`);

  if ((await lireEtape()) === CREATION) {
    if (!automatique) throw new Attendre("Les 3 scrutateurs publient leur clé, puis l'admin ouvre les inscriptions.");
    await publierCles(election);
  }
  if ((await lireEtape()) > VOTE) throw new Error("Le vote de cette élection est déjà fermé.");
  const electeurs = chargerElecteurs(election);
  if ((await lireEtape()) === INSCRIPTIONS) await inscrire(election, electeurs, automatique);
  if ((await lireEtape()) === VALIDATION) {
    if (!automatique) throw new Attendre("2 responsables valident la liste.");
    await valider(election);
  }
  await voter(election, electeurs);

  dire(`\nPrête : ${await contrat.nombreInscrits()} inscrits, ${await contrat.nombreVotes()} votes. Il reste le vote d'Awa.`);
  dire(`Page       ${SITE}/elections/${id}`);
  dire(`Awa        CNIE ${ELECTEURS[0].cnie}, fichier dans ${path.join(election.dossier, "electeurs/awa")}`);
  if (automatique) dire(`Scrutateurs : un fichier de clé par dossier scrutateur-1, 2 et 3 dans ${election.dossier}`);
}

try {
  await preparer();
  process.exit(0); // snarkjs garde des fils de calcul ouverts
} catch (erreur) {
  if (erreur instanceof Attendre) {
    dire(`\nÀ faire maintenant : ${erreur.message}\nEnsuite, relancez la même commande.`);
    process.exit(0);
  }
  console.error(`\nArrêt : ${erreur.shortMessage ?? erreur.message}`);
  process.exit(1);
}
