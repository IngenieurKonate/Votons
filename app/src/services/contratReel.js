// Les vrais contrats (contrat_interface.md, partie 6), avec les mêmes fonctions que contratFictif.js.
// Les lectures passent par le réseau choisi dans app/.env. Les écritures sont signées par MetaMask,
// ou en local par les comptes de test de Hardhat (mode « Compte d'essai »).
import { BrowserProvider, Contract, getAddress, isError, JsonRpcProvider } from "ethers";
import adresses from "../../../shared/contracts/adresses.json";
import FICHIER_ELECTION from "../../../shared/contracts/Election.json";
import FICHIER_FACTORY from "../../../shared/contracts/ElectionFactory.json";
import { fournisseurMetaMask, lireSession } from "./compte";
import { lireHistorique, reessayer } from "./historique";
import { LOCAL, RESEAU_VOULU, RESEAUX } from "./reseaux";

export const FACTORY = adresses[RESEAU_VOULU]?.ElectionFactory;

// Comptes de test de Hardhat (n° 0 à 7), les mêmes à chaque lancement de « npm run chaine »
export const COMPTES_LOCAUX = [
  "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
  "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
  "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
  "0x90F79bf6EB2c4f870365E785982E1f101E93b906",
  "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65",
  "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc",
  "0x976EA74026E726554dB657fA54763abd0C3a0aa9",
  "0x14dC79964da2C08b23698B3D3cc7Ca32193d9955",
];

const RPC = import.meta.env.VITE_RPC || RESEAUX[RESEAU_VOULU].ajout.rpcUrls[0];
const RELAYEUR = (import.meta.env.VITE_RELAYEUR || "http://localhost:3001").replace(/\/$/, "");

const lecteur = new JsonRpcProvider(RPC, RESEAU_VOULU, { staticNetwork: true });
// Les anciens événements viennent d'un service qui les garde tous (reseaux.js), une demande à la fois
const archives = new JsonRpcProvider(RESEAUX[RESEAU_VOULU].historique ?? RPC, RESEAU_VOULU, { staticNetwork: true, batchMaxCount: 1 });
const factory = FACTORY && new Contract(FACTORY, FICHIER_FACTORY.abi, lecteur);
const contrat = (adresse, qui = lecteur) => new Contract(adresse, FICHIER_ELECTION.abi, qui);

// ---------------------------------------------------------------- abonnés et relecture

const abonnes = new Set();
let minuterie = null;
const prevenir = () => abonnes.forEach((f) => f());

// Les autres officiels agissent aussi : tant qu'une page écoute, on relit toutes les 4 secondes
export function ecouter(f) {
  abonnes.add(f);
  minuterie ??= setInterval(prevenir, 4000);
  return () => {
    abonnes.delete(f);
    if (abonnes.size === 0) {
      clearInterval(minuterie);
      minuterie = null;
    }
  };
}

// ---------------------------------------------------------------- erreurs

// Transforme une erreur d'ethers en nom d'erreur de Votons (partie 6.7)
function traduire(erreur) {
  if (erreur.revert?.name) return new Error(erreur.revert.name);
  if (isError(erreur, "ACTION_REJECTED")) return new Error("DemandeRefusee");
  // 4100 : MetaMask n'a pas autorisé ce compte, ou ce réseau, pour notre site
  if ((erreur.error ?? erreur.info?.error)?.code === 4100) return new Error("MetaMaskNonAutorise", { cause: erreur });
  if (erreur.message && !erreur.code && /^[A-Z][A-Za-z]+$/.test(erreur.message)) return erreur; // déjà traduite
  // La blockchain locale a redémarré, mais MetaMask continue avec ses anciens numéros de transaction
  const details = [erreur.message, erreur.error?.message, erreur.error?.data?.message, erreur.info?.error?.message].join(" ");
  if (/nonce too (high|low)/i.test(details)) return new Error("MetaMaskHistorique", { cause: erreur });
  // Un compte d'essai qui n'est pas un compte de test de Hardhat : le nœud ne peut pas signer pour lui
  if (/invalid account/i.test(details)) return new Error("CompteNonSignable", { cause: erreur });
  // La vraie cause reste visible dans la console du navigateur (F12), pour comprendre une panne
  console.error("Votons, erreur réseau :", erreur);
  // MetaMask passe par sa propre adresse de la blockchain, réglée dans ses réseaux
  const viaMetaMask = lireSession().mode === "metamask" && erreur.code !== "NETWORK_ERROR" && !erreur.request;
  return new Error(viaMetaMask ? "MetaMaskReseau" : "ReseauIndisponible", { cause: erreur });
}

async function lire(action) {
  try {
    return await action();
  } catch (erreur) {
    throw traduire(erreur);
  }
}

// ---------------------------------------------------------------- lectures

const texte = (valeur) => (Array.isArray(valeur) ? valeur.map(texte) : String(valeur));
const memoireAdresses = new Map(); // numéro -> adresse, qui ne change jamais

async function adresseElection(id) {
  const numero = Number(id);
  if (!Number.isInteger(numero) || numero < 1 || String(id).trim() === "") throw new Error("ElectionInconnue");
  if (!memoireAdresses.has(numero)) {
    if (numero > Number(await factory.nombreElections())) throw new Error("ElectionInconnue");
    memoireAdresses.set(numero, await factory.elections(numero));
  }
  return memoireAdresses.get(numero);
}

export const lireElection = (id) =>
  lire(async () => {
    const adresse = await adresseElection(id);
    const e = contrat(adresse);
    const [numero, nom, admin, agent, candidats, responsables, scrutateurs, nbCases, debutVote, finVote, etape,
      feuilles, clePublique, nombreVotes, totaux] = await Promise.all([
      e.id(), e.nom(), e.admin(), e.agent(), e.candidats(), e.responsables(), e.scrutateurs(), e.nbCases(),
      e.debutVote(), e.finVote(), e.etape(), e.feuilles(), e.clePublique(), e.nombreVotes(), e.totauxChiffres(),
    ]);
    // ethers renvoie des « Result » : on les change en listes simples, que les pages connaissent
    const [listeResponsables, listeScrutateurs] = [[...responsables], [...scrutateurs]];
    const [cles, valides, parts, resultat] = await Promise.all([
      Promise.all(scrutateurs.map((s) => e.clePubliqueDe(s))),
      Promise.all(responsables.map((r) => e.aValide(r))),
      Promise.all(scrutateurs.map((s) => e.aDeposePart(s))),
      Number(etape) === 5 ? e.resultat() : null,
    ]);
    const publiees = Object.fromEntries(
      listeScrutateurs.map((s, i) => [s, texte(cles[i])]).filter(([, pk]) => pk.some((n) => n !== "0")),
    );
    return {
      id: Number(numero),
      adresse,
      nom,
      admin,
      agent,
      candidats: [...candidats],
      responsables: listeResponsables,
      scrutateurs: listeScrutateurs,
      nbCases: Number(nbCases),
      debutVote: Number(debutVote),
      finVote: Number(finVote),
      etape: Number(etape),
      feuilles: texte([...feuilles]),
      cles: publiees,
      nombreCles: Object.keys(publiees).length,
      clePublique: texte(clePublique),
      valides: listeResponsables.filter((_, i) => valides[i]),
      nombreValidations: valides.filter(Boolean).length,
      nombreInscrits: feuilles.length,
      nombreVotes: Number(nombreVotes),
      totaux: texte(totaux),
      // Le contrat dit seulement qui a déposé sa part : c'est ce dont les pages ont besoin
      parts: Object.fromEntries(listeScrutateurs.filter((_, i) => parts[i]).map((s) => [s, true])),
      resultat: resultat && [...resultat].map(Number),
    };
  });

export const listerElections = () =>
  lire(async () => {
    const nombre = Number(await factory.nombreElections());
    return Promise.all(Array.from({ length: nombre }, (_, i) => lireElection(i + 1)));
  });

export const totauxDechiffres = (id) =>
  lire(async () => texte(await contrat(await adresseElection(id)).totauxDechiffres()));

// ---------------------------------------------------------------- vérifications publiques

// Les événements d'une élection. `attendus` : { nom: nombre annoncé par le contrat }, pour s'arrêter
// dès que tout est trouvé. Rend { nom: [événements] }.
async function lireEvenements(adresse, attendus) {
  const { interface: abi } = contrat(adresse);
  const noms = Object.keys(attendus);
  const topics = [noms.map((nom) => abi.getEvent(nom).topicHash)];
  const compter = (evenements, nom) => evenements.filter((e) => e.name === nom).length;
  try {
    const trouves = await lireHistorique(
      async (fromBlock, toBlock) =>
        (await archives.getLogs({ address: adresse, topics, fromBlock, toBlock })).map((log) => {
          const { name, args } = abi.parseLog(log);
          return { name, args, blockNumber: log.blockNumber };
        }),
      {
        premier: adresses[RESEAU_VOULU].bloc,
        dernier: await reessayer(() => archives.getBlockNumber()),
        complet: (evenements) => noms.every((nom) => compter(evenements, nom) >= attendus[nom]),
      },
    );
    return Object.fromEntries(noms.map((nom) => [nom, trouves.filter((e) => e.name === nom)]));
  } catch (erreur) {
    console.error("Votons, historique illisible :", erreur);
    throw new Error("HistoriqueIndisponible", { cause: erreur });
  }
}

// Les votes chiffrés et les parts des scrutateurs, pour refaire le comptage (comptage.js)
export const lireVotesEtParts = ({ adresse, nombreVotes, scrutateurs }) =>
  lire(async () => {
    const { VoteAccepte: votes, PartDeposee: parts } = await lireEvenements(adresse, {
      VoteAccepte: nombreVotes,
      PartDeposee: scrutateurs.length,
    });
    return {
      votes: votes.map(({ args }) => ({ nullifier: String(args.nullifier), bulletin: texte(args.bulletin) })),
      parts: parts.map(({ args }) => texte(args.parts)),
    };
  });

// Le bloc où chaque électeur a été inscrit : { empreinte: numéro de bloc }
export const lireBlocsInscription = ({ adresse, feuilles }) =>
  lire(async () => {
    const { ElecteurInscrit: inscriptions } = await lireEvenements(adresse, { ElecteurInscrit: feuilles.length });
    return Object.fromEntries(inscriptions.map(({ args, blockNumber }) => [String(args.feuille), blockNumber]));
  });

const memoireDates = new Map(); // bloc -> date, qui ne change jamais

export const lireDateBloc = (bloc) => {
  if (!memoireDates.has(bloc)) {
    const lecture = lire(async () => (await lecteur.getBlock(bloc)).timestamp);
    lecture.catch(() => memoireDates.delete(bloc)); // une panne ne doit pas rester en mémoire
    memoireDates.set(bloc, lecture);
  }
  return memoireDates.get(bloc);
};

// Le vote qui porte ce numéro de reçu (le numéro de sa transaction)
export const chercherVote = (numero) =>
  lire(async () => {
    if (!/^0x[0-9a-f]{64}$/i.test(numero)) throw new Error("RecuInvalide");
    const recu = await lecteur.getTransactionReceipt(numero);
    if (!recu) throw new Error("RecuIntrouvable");
    for (const log of recu.logs) {
      const e = contrat(log.address);
      // N'importe quel contrat peut écrire un faux « VoteAccepte » : on accepte seulement les nôtres
      if (e.interface.parseLog(log)?.name !== "VoteAccepte" || !(await factory.estElection(log.address))) continue;
      const [id, nom, bloc] = await Promise.all([e.id(), e.nom(), lecteur.getBlock(recu.blockNumber)]);
      return { idElection: Number(id), nomElection: nom, bloc: recu.blockNumber, date: bloc.timestamp };
    }
    throw new Error("PasUnVote");
  });

// ---------------------------------------------------------------- écritures

// Celui qui signe : MetaMask, ou en local un compte de test de Hardhat, déverrouillé par le nœud
async function signataire() {
  const { mode, compte } = lireSession();
  if (!compte) throw new Error("NonAutorise");
  if (mode === "metamask") return new BrowserProvider(fournisseurMetaMask(), RESEAU_VOULU).getSigner(compte);
  if (RESEAU_VOULU !== LOCAL) throw new Error("MetaMaskNecessaire");
  return lecteur.getSigner(compte);
}

// Envoie la transaction, attend son bloc, puis fait relire les pages
const ecrire = (action) =>
  lire(async () => {
    const transaction = await action(await signataire());
    const recu = await transaction.wait();
    prevenir();
    return { transaction: transaction.hash, recu };
  });

const agir = (id, fonction, ...parametres) =>
  ecrire(async (qui) => contrat(await adresseElection(id), qui)[fonction](...parametres));

export async function creerElection(parametres) {
  const { transaction, recu } = await ecrire((qui) => factory.connect(qui).creerElection(parametres));
  const annonce = recu.logs.map((log) => factory.interface.parseLog(log)).find((l) => l?.name === "ElectionCreee");
  return { id: Number(annonce.args.id), transaction };
}

export const publierCle = (id, pk, preuve) => agir(id, "publierCle", pk, preuve);
export const ouvrirInscriptions = (id) => agir(id, "ouvrirInscriptions");
export const inscrire = (id, feuille) => agir(id, "inscrire", feuille);
export const inscrirePlusieurs = (id, feuilles) => agir(id, "inscrirePlusieurs", feuilles);
export const fermerInscriptions = (id) => agir(id, "fermerInscriptions");
export const validerListe = (id) => agir(id, "validerListe");
export const fermerVote = (id) => agir(id, "fermerVote");
export const deposerPart = (id, parts, preuve) => agir(id, "deposerPart", parts, preuve);
export const publierResultat = (id, voix) => agir(id, "publierResultat", voix);

// Le vote passe par le relayeur (partie 8) : l'électeur n'a ni wallet ni ETH
export async function envoyerVote(election, { preuve, nullifier, bulletin }) {
  let reponse;
  try {
    reponse = await fetch(`${RELAYEUR}/votes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ election: getAddress(election.adresse), preuve, nullifier: String(nullifier), bulletin: texte(bulletin) }),
    });
  } catch (erreur) {
    throw new Error("ReseauIndisponible", { cause: erreur });
  }
  const corps = await reponse.json().catch(() => ({}));
  if (!reponse.ok) throw new Error(corps.erreur ?? "ReseauIndisponible");
  prevenir();
  return { transaction: corps.transaction };
}
