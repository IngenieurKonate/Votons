// Les vrais contrats (contrat_interface.md, partie 6), avec les mêmes fonctions que contratFictif.js.
// Les lectures passent par le réseau choisi dans app/.env. Les écritures sont signées par MetaMask,
// ou en local par les comptes de test de Hardhat (mode « Compte d'essai »).
import { BrowserProvider, Contract, FetchRequest, getAddress, Interface, isError, JsonRpcProvider } from "ethers";
import adresses from "../../../shared/contracts/adresses.json";
import FICHIER_ELECTION from "../../../shared/contracts/Election.json";
import FICHIER_FACTORY from "../../../shared/contracts/ElectionFactory.json";
import { fournisseurMetaMask, lireSession } from "./compte";
import { lireHistorique, reessayer } from "./historique";
import { creerInterroger, estNommee, LIMITE } from "./lecture";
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

const { ajout, historique, lecturesGroupees, relecture, secours } = RESEAUX[RESEAU_VOULU];
const RPC = import.meta.env.VITE_RPC || ajout.rpcUrls[0];
const RELAYEUR = (import.meta.env.VITE_RELAYEUR || "http://localhost:3001").replace(/\/$/, "");

// Sans ces réglages, ethers insiste jusqu'à 5 minutes auprès d'un service qui ne répond pas
function acces(url, options) {
  const demande = new FetchRequest(url);
  demande.timeout = LIMITE;
  demande.setThrottleParams({ maxAttempts: 3 });
  return new JsonRpcProvider(demande, RESEAU_VOULU, { staticNetwork: true, ...options });
}

const lecteur = acces(RPC);
// Les anciens événements viennent d'un service qui les garde tous (reseaux.js), une demande à la fois
const archives = acces(historique ?? RPC, { batchMaxCount: 1 });
// Fait une lecture auprès de PublicNode, ou du service de secours s'il ne répond pas
const interroger = creerInterroger(secours ? [lecteur, acces(secours, { batchMaxCount: 3 })] : [lecteur]);
const factory = FACTORY && new Contract(FACTORY, FICHIER_FACTORY.abi, lecteur);
const contrat = (adresse, qui = lecteur) => new Contract(adresse, FICHIER_ELECTION.abi, qui);

// ---------------------------------------------------------------- abonnés et relecture

const abonnes = new Set();
let minuterie = null;
const prevenir = (raison) => abonnes.forEach((f) => f(raison));

// Après notre propre action, le service qui lit peut avoir un bloc de retard : on relit trois fois
const relireApresAction = () => [0, 2000, 5000].forEach((attente) => setTimeout(prevenir, attente));

// Les autres officiels agissent aussi : tant qu'une page écoute, on relit régulièrement (reseaux.js).
// Un onglet caché ne lit rien. Il relit dès qu'on y revient.
const relire = () => document.hidden || prevenir({ minuterie: true });

export function ecouter(f) {
  abonnes.add(f);
  if (minuterie === null) {
    minuterie = setInterval(relire, relecture);
    document.addEventListener("visibilitychange", relire);
  }
  return () => {
    abonnes.delete(f);
    if (abonnes.size === 0) {
      clearInterval(minuterie);
      minuterie = null;
      document.removeEventListener("visibilitychange", relire);
    }
  };
}

// ---------------------------------------------------------------- erreurs

const INTERFACES = [FICHIER_ELECTION, FICHIER_FACTORY].map(({ abi }) => new Interface(abi));

// Un refus du contrat avant l'envoi d'une transaction : ethers donne son code, sans le traduire
const nomDuRefus = ({ data }) =>
  typeof data === "string" && data.length >= 10
    ? INTERFACES.map((i) => i.parseError(data)?.name).find((nom) => nom && nom !== "Error" && nom !== "Panic")
    : undefined;

// Transforme une erreur d'ethers en nom d'erreur de Votons (partie 6.7)
export function traduire(erreur) {
  const refus = erreur.revert?.name ?? nomDuRefus(erreur);
  if (refus) return new Error(refus);
  if (isError(erreur, "ACTION_REJECTED")) return new Error("DemandeRefusee");
  // 4100 : MetaMask n'a pas autorisé ce compte, ou ce réseau, pour notre site
  if ((erreur.error ?? erreur.info?.error)?.code === 4100) return new Error("MetaMaskNonAutorise", { cause: erreur });
  if (estNommee(erreur)) return erreur; // déjà traduite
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

async function adresseElection(id, l) {
  const numero = Number(id);
  if (!Number.isInteger(numero) || numero < 1 || String(id).trim() === "") throw new Error("ElectionInconnue");
  if (!memoireAdresses.has(numero)) {
    const f = factory.connect(l);
    if (numero > Number(await f.nombreElections())) throw new Error("ElectionInconnue");
    memoireAdresses.set(numero, await f.elections(numero));
  }
  return memoireAdresses.get(numero);
}

const GROUPE = ["function aggregate3((address cible, bool echecPermis, bytes appel)[]) view returns ((bool reussi, bytes reponse)[])"];

// Pose des questions à une ou plusieurs élections : [{ adresse, questions: [[fonction, ...paramètres]] }].
// Rend une liste de réponses par élection. Sur Sepolia, tout part en une seule demande.
async function demander(l, demandes) {
  // La blockchain locale n'a pas ce contrat : on y pose les questions une par une
  if (!lecturesGroupees)
    return Promise.all(
      demandes.map(({ adresse, questions }) =>
        Promise.all(questions.map(([nom, ...parametres]) => contrat(adresse, l)[nom](...parametres))),
      ),
    );
  const [abi] = INTERFACES;
  const appels = demandes.flatMap(({ adresse, questions }) =>
    questions.map(([nom, ...parametres]) => [adresse, false, abi.encodeFunctionData(nom, parametres)]),
  );
  try {
    const reponses = [...(await new Contract(lecturesGroupees, GROUPE, l).aggregate3(appels))];
    return demandes.map(({ questions }) =>
      questions.map(([nom]) => abi.decodeFunctionResult(nom, reponses.shift().reponse)[0]),
    );
  } catch (erreur) {
    // De très grandes élections peuvent dépasser la taille d'une demande : on les lit alors une par une
    if (demandes.length === 1 || !isError(erreur, "CALL_EXCEPTION")) throw erreur;
    return (await Promise.all(demandes.map((demande) => demander(l, [demande])))).flat();
  }
}

const memoireFixe = new Map(); // adresse -> ce qui est écrit à la création, et ne change jamais
const FIXES = ["id", "nom", "admin", "agent", "candidats", "responsables", "scrutateurs", "nbCases", "debutVote", "finVote"];

async function lireFixes(l, liste) {
  const nouvelles = liste.filter((adresse) => !memoireFixe.has(adresse));
  if (nouvelles.length > 0) {
    const reponses = await demander(l, nouvelles.map((adresse) => ({ adresse, questions: FIXES.map((nom) => [nom]) })));
    nouvelles.forEach((adresse, i) => {
      const [id, nom, admin, agent, candidats, responsables, scrutateurs, nbCases, debutVote, finVote] = reponses[i];
      // ethers renvoie des « Result » : on les change en listes simples, que les pages connaissent
      memoireFixe.set(adresse, {
        id: Number(id),
        adresse,
        nom,
        admin,
        agent,
        candidats: [...candidats],
        responsables: [...responsables],
        scrutateurs: [...scrutateurs],
        nbCases: Number(nbCases),
        debutVote: Number(debutVote),
        finVote: Number(finVote),
      });
    });
  }
  return liste.map((adresse) => memoireFixe.get(adresse));
}

// Ce qui change pendant une élection
const questionsDuMoment = ({ adresse, responsables, scrutateurs }) => ({
  adresse,
  questions: [
    ["etape"], ["feuilles"], ["clePublique"], ["nombreVotes"], ["totauxChiffres"], ["resultat"],
    ...scrutateurs.map((s) => ["clePubliqueDe", s]),
    ...scrutateurs.map((s) => ["aDeposePart", s]),
    ...responsables.map((r) => ["aValide", r]),
  ],
});

function assembler(fixe, [etape, feuilles, clePublique, nombreVotes, totaux, resultat, ...suite]) {
  const { responsables, scrutateurs } = fixe;
  const cles = suite.slice(0, scrutateurs.length);
  const parts = suite.slice(scrutateurs.length, 2 * scrutateurs.length);
  const valides = suite.slice(2 * scrutateurs.length);
  const publiees = Object.fromEntries(
    scrutateurs.map((s, i) => [s, texte(cles[i])]).filter(([, pk]) => pk.some((n) => n !== "0")),
  );
  return {
    ...fixe,
    etape: Number(etape),
    feuilles: texte([...feuilles]),
    cles: publiees,
    nombreCles: Object.keys(publiees).length,
    clePublique: texte(clePublique),
    valides: responsables.filter((_, i) => valides[i]),
    nombreValidations: valides.filter(Boolean).length,
    nombreInscrits: feuilles.length,
    nombreVotes: Number(nombreVotes),
    totaux: texte(totaux),
    // Le contrat dit seulement qui a déposé sa part : c'est ce dont les pages ont besoin
    parts: Object.fromEntries(scrutateurs.filter((_, i) => parts[i]).map((s) => [s, true])),
    resultat: Number(etape) === 5 ? [...resultat].map(Number) : null,
  };
}

async function lireLesElections(l, liste) {
  if (liste.length === 0) return [];
  const fixes = await lireFixes(l, liste);
  const reponses = await demander(l, fixes.map(questionsDuMoment));
  return fixes.map((fixe, i) => assembler(fixe, reponses[i]));
}

export const lireElection = (id) =>
  lire(() => interroger(async (l) => (await lireLesElections(l, [await adresseElection(id, l)]))[0]));

export const listerElections = () =>
  lire(() =>
    interroger(async (l) => {
      const f = factory.connect(l);
      const nombre = Number(await f.nombreElections());
      const liste = await Promise.all(
        Array.from({ length: nombre }, async (_, i) => {
          if (!memoireAdresses.has(i + 1)) memoireAdresses.set(i + 1, await f.elections(i + 1));
          return memoireAdresses.get(i + 1);
        }),
      );
      return lireLesElections(l, liste);
    }),
  );

export const totauxDechiffres = (id) =>
  lire(() => interroger(async (l) => texte(await contrat(await adresseElection(id, l), l).totauxDechiffres())));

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
    const lecture = lire(async () => interroger(async (l) => (await l.getBlock(bloc)).timestamp));
    lecture.catch(() => memoireDates.delete(bloc)); // une panne ne doit pas rester en mémoire
    memoireDates.set(bloc, lecture);
  }
  return memoireDates.get(bloc);
};

// Le vote qui porte ce numéro de reçu (le numéro de sa transaction)
export const chercherVote = (numero) =>
  lire(async () => {
    if (!/^0x[0-9a-f]{64}$/i.test(numero)) throw new Error("RecuInvalide");
    // PublicNode oublie aussi les anciens reçus : on demande alors au service qui garde tout
    const recu =
      (await interroger((l) => l.getTransactionReceipt(numero))) ??
      (await reessayer(() => archives.getTransactionReceipt(numero)));
    if (!recu) throw new Error("RecuIntrouvable");
    for (const log of recu.logs) {
      const e = contrat(log.address);
      // N'importe quel contrat peut écrire un faux « VoteAccepte » : on accepte seulement les nôtres
      if (e.interface.parseLog(log)?.name !== "VoteAccepte" || !(await interroger((l) => factory.connect(l).estElection(log.address)))) continue;
      const [[{ id, nom }], date] = await Promise.all([
        interroger((l) => lireFixes(l, [log.address])),
        lireDateBloc(recu.blockNumber),
      ]);
      return { idElection: id, nomElection: nom, bloc: recu.blockNumber, date };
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
    relireApresAction();
    return { transaction: transaction.hash, recu };
  });

const agir = (id, fonction, ...parametres) =>
  ecrire(async (qui) =>
    contrat(await interroger((l) => adresseElection(id, l)), qui)[fonction](...parametres));

export async function creerElection(parametres) {
  const { transaction, recu } = await ecrire((qui) => factory.connect(qui).creerElection(parametres));
  const annonce = recu.logs.map((log) => factory.interface.parseLog(log)).find((l) => l?.name === "ElectionCreee");
  const id = Number(annonce.args.id);
  memoireAdresses.set(id, annonce.args.adresse); // la page de l'élection s'ouvre sans la rechercher
  return { id, transaction };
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
  relireApresAction();
  return { transaction: corps.transaction };
}

// L'offre gratuite de Render endort le relayeur après 15 minutes sans visite. Le site le réveille dès
// son ouverture, puis le garde éveillé tant que l'onglet est visible : le premier vote n'attend pas.
export function garderRelayeurEveille() {
  const reveiller = () => document.hidden || fetch(RELAYEUR, { mode: "no-cors" }).catch(() => {});
  reveiller();
  setInterval(reveiller, 10 * 60_000);
  document.addEventListener("visibilitychange", reveiller);
}
