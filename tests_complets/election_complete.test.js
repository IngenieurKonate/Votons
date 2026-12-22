// Deux élections entières sur la blockchain locale, avec les VRAIS vérificateurs et de vraies preuves.
// Les contrats de Karamo, les circuits et les calculs communs, et les entrées des preuves que le site utilisera.
//   1. Trois électeurs : chaque étape accepte une vraie preuve et refuse une fausse.
//   2. Tétouan : les 20 électeurs de la démo, 3 scrutateurs, un double vote refusé, un résultat juste.
// Commande, depuis la racine :  npm run tests:complets
// Une seule des deux :          npm run tests:complets -- --grep Tétouan
const path = require("path");
const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");
const snarkjs = require("snarkjs");

const ZK = path.join(__dirname, "../shared/zk");
const fichiers = (nom) => [path.join(ZK, `${nom}.wasm`), path.join(ZK, `${nom}.zkey`)];

let C, P; // calculs communs et entrées des preuves
before(async () => {
  C = await import("../shared/crypto/calculs.mjs");
  P = await import("../shared/crypto/preuves.mjs");
});

// Crée la preuve et la met au format du contrat
async function prouver(nom, entree) {
  const { proof, publicSignals } = await snarkjs.groth16.fullProve(P.versTexte(entree), ...fichiers(nom));
  return { preuve: P.preuvePourContrat(await snarkjs.groth16.exportSolidityCallData(proof, publicSignals)), publicSignals };
}

// Déploie comme blockchain/scripts/deployer.js, avec les vrais vérificateurs, puis crée l'élection
async function creerElection({ nom, candidats }) {
  const [admin, agent, r1, r2, r3, s1, s2, s3, relayeur] = await ethers.getSigners();
  const comptes = { admin, agent, responsables: [r1, r2, r3], scrutateurs: [s1, s2, s3], relayeur };
  const poseidon = await ethers.deployContract("PoseidonT3");
  const factory = await ethers.deployContract(
    "ElectionFactory",
    [await ethers.deployContract("VoteVerifier"), await ethers.deployContract("DecryptVerifier")],
    { libraries: { PoseidonT3: await poseidon.getAddress() } },
  );
  const maintenant = await time.latest();
  const parametres = {
    nom,
    candidats,
    agent: agent.address,
    responsables: [r1.address, r2.address, r3.address],
    scrutateurs: [s1.address, s2.address, s3.address],
    debutVote: maintenant + 3600,
    finVote: maintenant + 86400,
  };
  const adresse = await factory.creerElection.staticCall(parametres);
  await (await factory.creerElection(parametres)).wait();
  return { comptes, election: await ethers.getContractAt("Election", adresse) };
}

describe("Trois électeurs : le contrat accepte une vraie preuve et refuse une fausse", function () {
  this.timeout(1_800_000);
  let election, comptes, cles, electeurs, gaz = {};

  before(async () => {
    ({ election, comptes } = await creerElection({
      nom: "Élection du maire de Tétouan",
      candidats: ["Yassine A.", "Salma T.", "Omar B.", "Nadia K."],
    }));
    cles = comptes.scrutateurs.map(() => C.creerCleScrutateur());
    electeurs = ["AB123456", "CD234567", "EF345678"].map((cnie) => ({ cnie, secret: C.creerSecret() }));
  });

  it("1. chaque scrutateur publie sa clé avec une vraie preuve ; une fausse est refusée", async () => {
    const { preuve } = await prouver("decrypt", P.entreeCle(cles[0], C.G));
    // La preuve de la clé n° 1 ne marche pas pour une autre clé
    await expect(election.connect(comptes.scrutateurs[0]).publierCle(cles[1].pk, preuve)).to.be.revertedWithCustomError(
      election,
      "PreuveInvalide",
    );
    for (const [i, s] of comptes.scrutateurs.entries()) {
      const { preuve: p } = i === 0 ? { preuve } : await prouver("decrypt", P.entreeCle(cles[i], C.G));
      const recu = await (await election.connect(s).publierCle(cles[i].pk, p)).wait();
      gaz.cle = recu.gasUsed;
    }
    await election.ouvrirInscriptions();
    expect([...(await election.clePublique())]).to.deep.equal(C.additionnerCles(cles.map((c) => c.pk)));
  });

  it("2. l'agent inscrit 3 électeurs, puis 2 responsables valident la liste", async () => {
    for (const e of electeurs)
      await election.connect(comptes.agent).inscrire(C.calculerFeuille(C.encoderCnie(e.cnie), C.empreinteSecret(e.secret)));
    await election.fermerInscriptions();
    await election.connect(comptes.responsables[0]).validerListe();
    await election.connect(comptes.responsables[2]).validerListe();
    await time.increaseTo(await election.debutVote());
    expect(await election.etape()).to.equal(3n);
  });

  it("3. trois vrais votes sont acceptés ; le double vote, un bulletin modifié et une fausse preuve sont refusés", async () => {
    const pk = [...(await election.clePublique())];
    const feuilles = [...(await election.feuilles())];
    const id = await election.id();
    const nbCases = Number(await election.nbCases());
    const voter = (preuve, e) => election.connect(comptes.relayeur).voter(preuve, e.nullifier, e.bulletin);

    const entrees = [];
    for (const [i, numeroCase] of [1, 4, 1].entries()) {
      const debut = Date.now();
      const entree = await P.entreeVote({ ...electeurs[i], idElection: id, feuilles, nbCases, pk, numeroCase });
      const { preuve, publicSignals } = await prouver("vote", entree);
      gaz.tempsPreuveVote = Date.now() - debut;
      expect(publicSignals).to.deep.equal(P.signauxVote(entree)); // l'ordre attendu par le contrat
      entrees.push({ entree, preuve });
    }

    // Le relayeur change un seul nombre du bulletin : la preuve ne correspond plus
    const { entree, preuve } = entrees[0];
    const modifie = { ...entree, bulletin: entree.bulletin.map((c, i) => (i === 0 ? [c[0], c[1], c[2], c[3] + 1n] : c)) };
    await expect(voter(preuve, modifie)).to.be.revertedWithCustomError(election, "PreuveInvalide");
    // La preuve d'Awa utilisée pour le bulletin d'un autre électeur
    await expect(voter(preuve, entrees[1].entree)).to.be.revertedWithCustomError(election, "PreuveInvalide");

    for (const { entree: e, preuve: p } of entrees) gaz.vote = (await (await voter(p, e)).wait()).gasUsed;
    await expect(voter(preuve, entree)).to.be.revertedWithCustomError(election, "DoubleVote");
    // Revoter avec nullifier + p : même preuve pour le circuit, mais refusée par le contrat
    await expect(voter(preuve, { ...entree, nullifier: entree.nullifier + C.P })).to.be.revertedWithCustomError(
      election,
      "PreuveInvalide",
    );
    expect(await election.nombreVotes()).to.equal(3n);
  });

  it("4. les 3 scrutateurs déposent leur part avec une vraie preuve ; une fausse part est refusée", async () => {
    await election.fermerVote();
    const totaux = (await election.totauxChiffres()).map((t) => [...t]);
    const A = totaux.map(([ax, ay]) => [ax, ay]);

    const faussesParts = C.calculerParts(cles[0].sk, totaux).map((d, i) => (i === 1 ? C.additionner(d, C.G) : d));
    // Le circuit refuse même de créer la preuve d'une fausse part
    const impossible = await prouver("decrypt", P.entreeDechiffrement({ ...cles[0], A, D: faussesParts })).then(
      () => false,
      () => true,
    );
    expect(impossible).to.equal(true);

    for (const [i, s] of comptes.scrutateurs.entries()) {
      const D = C.calculerParts(cles[i].sk, totaux);
      const { preuve } = await prouver("decrypt", P.entreeDechiffrement({ ...cles[i], A, D }));
      if (i === 0) {
        // Une vraie preuve avec des parts modifiées après coup
        await expect(election.connect(s).deposerPart(faussesParts, preuve)).to.be.revertedWithCustomError(
          election,
          "PreuveInvalide",
        );
      }
      gaz.part = (await (await election.connect(s).deposerPart(D, preuve)).wait()).gasUsed;
    }
  });

  it("5. le résultat juste est publié, un faux est refusé", async () => {
    const points = (await election.totauxDechiffres()).map((p) => [...p]);
    const nbCases = Number(await election.nbCases());
    const voix = points.slice(0, nbCases).map((p) => C.retrouverTotal(p, 3));
    expect(voix).to.deep.equal([0, 2, 0, 0, 1]);
    await expect(election.publierResultat([1, 1, 0, 0, 1])).to.be.revertedWithCustomError(election, "ResultatFaux");
    await election.publierResultat(voix);
    expect((await election.resultat()).map(Number)).to.deep.equal([0, 2, 0, 0, 1]);
    expect(await election.etape()).to.equal(5n);
    console.log(
      `      gaz : clé ${gaz.cle}, vote ${gaz.vote}, part ${gaz.part} · une preuve de vote : ${(gaz.tempsPreuveVote / 1000).toFixed(1)} s`,
    );
  });
});

describe("Tétouan : 20 électeurs, 3 scrutateurs, double vote refusé, résultat juste", function () {
  this.timeout(1_800_000);
  const SALMA = 1, OMAR = 2;
  let election, comptes, cles, electeurs, contexte;

  const voter = ({ preuve, entree }) =>
    election.connect(comptes.relayeur).voter(preuve, entree.nullifier, entree.bulletin);

  async function preparerVote({ cnie, secret, choix }) {
    const entree = await P.entreeVote({ cnie, secret, numeroCase: choix, ...contexte });
    return { entree, ...(await prouver("vote", entree)) };
  }

  before(async () => {
    const { ELECTEURS, ELECTION } = await import("../demo/donnees.mjs");
    ({ election, comptes } = await creerElection(ELECTION));
    cles = comptes.scrutateurs.map(() => C.creerCleScrutateur());
    // Dans la démo, Awa vote en direct : ici, elle choisit Salma
    electeurs = ELECTEURS.map((e) => ({ choix: SALMA, ...e, secret: C.creerSecret() }));
    expect(electeurs).to.have.length(20);
  });

  it("1. les 3 scrutateurs publient leur clé, l'agent inscrit la liste des 20, 2 responsables la valident", async () => {
    for (const [i, s] of comptes.scrutateurs.entries()) {
      const { preuve } = await prouver("decrypt", P.entreeCle(cles[i], C.G));
      await election.connect(s).publierCle(cles[i].pk, preuve);
    }
    await election.ouvrirInscriptions();
    const liste = electeurs.map((e) => C.calculerFeuille(C.encoderCnie(e.cnie), C.empreinteSecret(e.secret)));
    await election.connect(comptes.agent).inscrirePlusieurs(liste);
    expect(await election.nombreInscrits()).to.equal(20n);
    await election.fermerInscriptions();
    await election.connect(comptes.responsables[0]).validerListe();
    await election.connect(comptes.responsables[1]).validerListe();
    await time.increaseTo(await election.debutVote());
    expect(await election.etape()).to.equal(3n);
    contexte = {
      idElection: await election.id(),
      feuilles: [...(await election.feuilles())],
      nbCases: Number(await election.nbCases()),
      pk: [...(await election.clePublique())],
    };
  });

  it("2. les 20 votes sont acceptés, avec 20 vraies preuves", async () => {
    const debut = Date.now();
    // Une preuve occupe déjà tout le processeur : en faire plusieurs à la fois ne va pas plus vite
    for (const e of electeurs) await (await voter(await preparerVote(e))).wait();
    expect(await election.nombreVotes()).to.equal(20n);
    console.log(`      20 preuves et 20 votes : ${((Date.now() - debut) / 1000).toFixed(0)} s`);
  });

  it("3. Awa ne peut pas voter une 2e fois, même avec une nouvelle preuve et un autre choix", async () => {
    const totauxAvant = await election.totauxChiffres();
    const deuxieme = await preparerVote({ ...electeurs[0], choix: OMAR });
    await expect(voter(deuxieme)).to.be.revertedWithCustomError(election, "DoubleVote");
    expect(await election.nombreVotes()).to.equal(20n);
    expect(await election.totauxChiffres()).to.deep.equal(totauxAvant);
  });

  it("4. les 3 scrutateurs dépouillent et le résultat est juste ; un faux est refusé", async () => {
    await election.fermerVote();
    const totaux = (await election.totauxChiffres()).map((t) => [...t]);
    const A = totaux.map(([ax, ay]) => [ax, ay]);
    for (const [i, s] of comptes.scrutateurs.entries()) {
      const D = C.calculerParts(cles[i].sk, totaux);
      const { preuve } = await prouver("decrypt", P.entreeDechiffrement({ ...cles[i], A, D }));
      await election.connect(s).deposerPart(D, preuve);
    }
    const points = (await election.totauxDechiffres()).map((p) => [...p]);
    const voix = points.slice(0, contexte.nbCases).map((p) => C.retrouverTotal(p, electeurs.length));
    // Yassine, Salma, Omar, Nadia, vote blanc : compté à la main dans demo/donnees.mjs, avec Awa pour Salma
    expect(voix).to.deep.equal([6, 7, 3, 3, 1]);
    await expect(election.publierResultat([7, 6, 3, 3, 1])).to.be.revertedWithCustomError(election, "ResultatFaux");
    await election.publierResultat(voix);
    expect((await election.resultat()).map(Number)).to.deep.equal([6, 7, 3, 3, 1]);
    expect(await election.etape()).to.equal(5n);
  });
});
