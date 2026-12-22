// Point de départ : lit la configuration, puis ouvre le serveur.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { FetchRequest, formatEther, JsonRpcProvider, Network, Wallet } from "ethers";
import { creerApp } from "./app.js";
import { creerEnvoi } from "./envoi.js";

dotenv.config({ path: fileURLToPath(new URL(".env", import.meta.url)), quiet: true });
const { CLE_PRIVEE, RPC_URL, RESEAU, SITES, PORT = 3001 } = process.env;

function arreter(message) {
  console.error(message);
  process.exit(1);
}

if (!CLE_PRIVEE || !RPC_URL || !RESEAU || !SITES)
  arreter("Configuration incomplète. Copiez relayer/.env.example vers relayer/.env.");

const ADRESSES = new URL("../shared/contracts/adresses.json", import.meta.url);
if (!existsSync(ADRESSES))
  arreter("Le fichier shared/contracts/adresses.json manque. Déployez d'abord les contrats.");
const factory = JSON.parse(readFileSync(ADRESSES, "utf8"))[RESEAU]?.ElectionFactory;
if (!factory) arreter(`Aucun contrat pour le réseau ${RESEAU} dans adresses.json.`);

const requete = new FetchRequest(RPC_URL);
requete.timeout = 15_000;
const provider = new JsonRpcProvider(requete, Number(RESEAU), {
  staticNetwork: Network.from(Number(RESEAU)), // évite d'attendre sans fin si le réseau est en panne
  cacheTimeout: -1, // toujours relire la blockchain, jamais une réponse gardée en mémoire
});
provider.pollingInterval = 1000;

let wallet;
try {
  wallet = new Wallet(CLE_PRIVEE, provider);
} catch {
  arreter("CLE_PRIVEE n'est pas une clé valide.");
}

const sites = SITES.split(",").map((site) => site.trim().replace(/\/$/, ""));
creerApp({ envoyer: creerEnvoi({ wallet, factory }), sites }).listen(PORT, async (erreur) => {
  if (erreur) arreter(`Impossible d'ouvrir le port ${PORT} : ${erreur.code}`);
  console.log(`Relayeur prêt sur le port ${PORT}, réseau ${RESEAU}`);
  console.log(`Wallet : ${wallet.address}`);
  try {
    console.log(`Solde : ${formatEther(await provider.getBalance(wallet.address))} ETH`);
  } catch {
    console.error("La blockchain ne répond pas. Vérifiez RPC_URL.");
  }
});
