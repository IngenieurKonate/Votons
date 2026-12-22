// Démarre tout Votons en local, avec une seule commande :
//
//   npm run votons         blockchain, contrats, relayeur et site
//   npm run votons demo    la même chose, avec l'élection de démo (20 inscrits, 19 votes)
//
// Ctrl + C arrête tout. Le réseau local est imposé ici : les fichiers .env ne sont pas modifiés.
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { HDNodeWallet, JsonRpcProvider, parseEther, toQuantity } from "ethers";

const RACINE = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const RPC = "http://127.0.0.1:8545";
const RELAYEUR = "http://localhost:3001";
const SITE = "http://localhost:5173";
const HARDHAT = path.join(RACINE, "node_modules/hardhat/internal/cli/bootstrap.js");
const VITE = path.join(RACINE, "node_modules/vite/bin/vite.js");

// Compte de test n° 19 de Hardhat, le même sur tous les ordinateurs : jamais d'argent réel dessus
const compteRelayeur = HDNodeWallet.fromPhrase(
  "test test test test test test test test test test test junk", undefined, "m/44'/60'/0'/0/19");

const AVEC_DEMO = process.argv.slice(2).some((mot) => /^(--)?d[ée]mo$/i.test(mot));

const dire = (texte) => console.log(texte);
const processus = new Set();
let fini = false;

function arreter(code = 0) {
  if (fini) return;
  fini = true;
  for (const p of processus) p.kill();
  process.exit(code);
}
process.on("SIGINT", () => {
  console.log("\nTout est arrêté. L'élection locale est effacée.");
  arreter();
});
process.on("SIGTERM", () => arreter());
process.on("SIGHUP", () => arreter());

function echouer(message) {
  console.error(`\n${message}`);
  arreter(1);
}

// Lance un programme Node. `bavard` : ses messages s'affichent. Sinon, seulement s'il échoue.
function lancer(nom, args, { dossier = RACINE, env = {}, bavard = false } = {}) {
  const p = spawn(process.execPath, args, {
    cwd: dossier, env: { ...process.env, ...env }, stdio: bavard ? "inherit" : ["ignore", "pipe", "pipe"],
  });
  processus.add(p);
  let messages = "";
  const garder = (morceau) => (messages = (messages + morceau).slice(-3000));
  p.stdout?.on("data", garder);
  p.stderr?.on("data", garder);
  const fin = new Promise((ok) => p.on("exit", (code) => { processus.delete(p); ok(code); }));
  return { nom, fin, messages: () => messages };
}

// Un serveur doit rester ouvert : s'il s'arrête, on arrête tout
function serveur(...args) {
  const s = lancer(...args);
  s.fin.then(() => fini || echouer(`${s.nom} s'est arrêté :\n${s.messages()}`));
}

// Une tâche doit finir sans erreur
async function tache(...args) {
  const t = lancer(...args);
  if ((await t.fin) !== 0 && !fini) echouer(`${t.nom} : échec.\n${t.messages()}`);
}

const ouvert = (port, hote) =>
  new Promise((ok) => {
    const prise = net.connect({ port, host: hote });
    prise.on("connect", () => { prise.destroy(); ok(true); });
    prise.on("error", () => ok(false));
  });
const occupe = async (port) => (await ouvert(port, "127.0.0.1")) || (await ouvert(port, "::1"));

async function attendre(port, nom) {
  for (let i = 0; i < 240; i++) {
    if (await occupe(port)) return;
    await new Promise((ok) => setTimeout(ok, 250));
  }
  echouer(`${nom} ne répond pas après une minute.`);
}

// Donne de l'ETH local aux comptes MetaMask de demo/.env (OFFICIELS), et un numéro de transaction plus grand
// que le dernier connu de MetaMask : sinon il refuse après un redémarrage de la blockchain (voir preparer.mjs)
async function preparerMetaMask() {
  const { parsed } = dotenv.config({ path: path.join(RACINE, "demo/.env"), processEnv: {}, quiet: true });
  const comptes = (parsed?.OFFICIELS ?? "").split(",").map((a) => a.trim()).filter(Boolean);
  if (comptes.length === 0) return;
  const blockchain = new JsonRpcProvider(RPC);
  for (const compte of comptes) {
    await blockchain.send("hardhat_setBalance", [compte, toQuantity(parseEther("10"))]);
    await blockchain.send("hardhat_setNonce", [compte, toQuantity(Math.floor(Date.now() / 1000))]);
  }
  await blockchain.send("evm_mine", []);
  blockchain.destroy();
  dire(`   ETH local donné à ${comptes.length} comptes MetaMask`);
}

for (const [port, nom] of [[8545, "La blockchain locale"], [3001, "Le relayeur"], [5173, "Le site"]])
  if (await occupe(port)) echouer(`${nom} tourne déjà (port ${port}). Fermez-le, puis recommencez.`);

dire("1  Blockchain locale...");
serveur("La blockchain", [HARDHAT, "node"], { dossier: path.join(RACINE, "blockchain") });
await attendre(8545, "La blockchain");

dire("2  Contrats...");
await tache("Déploiement", [HARDHAT, "run", "scripts/deployer.js", "--network", "localhost"], {
  dossier: path.join(RACINE, "blockchain"),
});
await preparerMetaMask().catch((erreur) => echouer(`Comptes MetaMask de demo/.env : ${erreur.message}`));

dire("3  Relayeur...");
serveur("Le relayeur", ["relayer/serveur.js"], {
  env: { CLE_PRIVEE: compteRelayeur.privateKey, RPC_URL: RPC, RESEAU: "31337", SITES: SITE, PORT: "3001" },
});
await attendre(3001, "Le relayeur");

dire("4  Site...");
serveur("Le site", [VITE, "app", "--strictPort"], {
  env: { VITE_RESEAU: "31337", VITE_RPC: RPC, VITE_RELAYEUR: RELAYEUR, VITE_DONNEES: "" },
});
await attendre(5173, "Le site");
dire(`   Le site est ouvert : ${SITE}`);

if (AVEC_DEMO) {
  dire("5  Élection de démo (20 inscrits, 19 votes), environ 3 minutes...\n");
  await tache("Élection de démo", ["demo/preparer.mjs"], {
    env: { RPC_URL: RPC, RELAYEUR, SITE }, bavard: true,
  });
}

if (!fini) dire(`\nTout est prêt : ${SITE}\nLaissez cette fenêtre ouverte. Ctrl + C arrête tout.`);
