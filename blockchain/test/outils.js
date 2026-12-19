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

// ---------------------------------------------------------------- calculs de l'électeur et des scrutateurs
// Ces calculs seront faits par le navigateur (Bachirou) et par les circuits (Michel). Ici, ils servent
// à fabriquer de vrais bulletins chiffrés pour tester le contrat, avec circomlibjs comme référence.

const { randomBytes } = require("crypto");
const { buildBabyjub, buildPoseidon } = require("circomlibjs");

const P = 21888242871839275222246405745257275088548364400416034343698204186575808495617n;
const L = 2736030358979909402780800718157159386076813972158567259200215660948447373041n;
const NEUTRE = [0n, 1n];

let crypto; // construit une seule fois

async function outilsCrypto() {
  if (crypto) return crypto;
  const babyJub = await buildBabyjub();
  const poseidon = await buildPoseidon();
  const F = babyJub.F;

  const versNombres = (p) => [F.toObject(p[0]), F.toObject(p[1])];
  const versCircom = ([x, y]) => [F.e(x), F.e(y)];
  const G = versNombres(babyJub.Base8);
  const fois = (k, point) => versNombres(babyJub.mulPointEscalar(versCircom(point), k));
  const plus = (p1, p2) => versNombres(babyJub.addPoint(versCircom(p1), versCircom(p2)));
  const moins = (p1, [x, y]) => plus(p1, [(P - x) % P, y]);
  const hash = (...entrees) => F.toObject(poseidon(entrees));
  const aleatoire = () => (BigInt("0x" + randomBytes(32).toString("hex")) % (L - 1n)) + 1n; // entre 1 et L - 1

  // Bulletin pour la case `choix` : A_i = r_i·G et B_i = v_i·G + r_i·PK, pour les 10 cases (partie 4)
  function chiffrer(pk, choix) {
    const bulletin = [];
    for (let i = 0; i < 10; i++) {
      const r = aleatoire();
      const A = fois(r, G);
      const B = plus(i === choix ? G : NEUTRE, fois(r, pk));
      bulletin.push([A[0], A[1], B[0], B[1]]);
    }
    return bulletin;
  }

  // Déchiffre les totaux avec la somme des clés secrètes : t·G = B - sk·A, puis cherche t
  function dechiffrer(totaux, nbCases, skTotal, maximum = 100) {
    const voix = [];
    for (let i = 0; i < nbCases; i++) {
      const [ax, ay, bx, by] = totaux[i];
      const tG = moins([bx, by], fois(skTotal % L, [ax, ay]));
      let t = 0;
      while (t <= maximum && fois(BigInt(t), G).some((c, k) => c !== tG[k])) t++;
      if (t > maximum) throw new Error(`case ${i} : pas de t trouvé`);
      voix.push(t);
    }
    return voix;
  }

  crypto = { G, fois, plus, moins, hash, aleatoire, chiffrer, dechiffrer };
  return crypto;
}

// ---------------------------------------------------------------- une élection de Tétouan prête à voter

const SK = [123456789n, 987654321n, 555555555n]; // morceaux de clé des 3 scrutateurs
const SK_TOTAL = SK.reduce((a, b) => a + b, 0n); // PK = (sk1 + sk2 + sk3)·G
const CASE_VIDE = [0n, 1n, 0n, 1n]; // total d'une case sans vote : A = B = (0, 1)

// Électeurs de l'exemple : [cnie, secret]
const ELECTEURS = [
  [4702375052605404470n, 20261219n], // Awa, CNIE « AB123456 »
  [4702375052605404471n, 31415926n],
  [4702375052605404472n, 27182818n],
];

// Toutes les étapes précédentes, jusqu'à l'ouverture du vote (date de début atteinte)
async function voteOuvert() {
  const c = await deployerVotons();
  const k = await outilsCrypto();
  const election = await creer(c.factory, c.tetouan());

  const scrutateurs = [c.s1, c.s2, c.s3];
  for (let i = 0; i < 3; i++) await election.connect(scrutateurs[i]).publierCle(k.fois(SK[i], k.G), PREUVE_VIDE);
  await election.ouvrirInscriptions();

  for (const [cnie, secret] of ELECTEURS) await election.connect(c.agent).inscrire(k.hash(k.hash(cnie), k.hash(secret)));
  await election.fermerInscriptions();
  await election.connect(c.r1).validerListe();
  await election.connect(c.r2).validerListe();
  await time.increaseTo(c.tetouan().debutVote);

  const pk = [...(await election.clePublique())];
  const id = await election.id();
  // Le nullifier de l'électeur n° e : Poseidon(secret, idElection) (partie 4)
  const nullifier = (e) => k.hash(ELECTEURS[e][1], id);
  return { ...c, k, election, pk, id, nullifier, scrutateurs, relayeur: c.autre };
}

module.exports = {
  JOUR, CANDIDATS_TETOUAN, ETAPE, PREUVE_VIDE, P, L, NEUTRE, SK, SK_TOTAL, CASE_VIDE, ELECTEURS,
  deployerVotons, creer, outilsCrypto, voteOuvert,
};
