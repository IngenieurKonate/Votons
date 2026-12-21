import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { calculerParts, chiffrerCase, clePublique, P } from "../src/services/calculs";
import { cleExemple } from "../src/services/donneesFictives";
import { ETAPE } from "../src/services/etapes";
import { exempleTetouan } from "../src/services/exempleTetouan";
import { enSecondes, verifierSaisie, versParametres } from "../src/services/formulaireElection";
import { compterVoix } from "../src/services/resultat";

// Chaque test repart d'un contrat neuf, sans l'attente qui imite la blockchain
let contrat, utiliserCompte;
beforeEach(async () => {
  vi.stubGlobal("setTimeout", (suite) => queueMicrotask(suite));
  vi.resetModules();
  contrat = await import("../src/services/contratFictif");
  ({ utiliserCompte } = await import("../src/services/compte"));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

// Numéros des élections d'exemple
const VOTE = 1;
const INSCRIPTIONS = 2;
const VALIDATION = 3;
const CREATION = 4;
const DEPOUILLEMENT = 5;

const INCONNU = "0x000000000000000000000000000000000000dEaD";
const lire = (id) => contrat.lireElection(id);
// De petits nombres à la place du hasard, pour des tests rapides
const bulletin = (n, { clePublique }) =>
  Array.from({ length: 10 }, (_, i) => chiffrerCase(i === n ? 1 : 0, i + 2, clePublique));

const parts = async (id, sk) => calculerParts(sk, (await lire(id)).totaux);
const voixDe = async (id) => compterVoix(await lire(id), await contrat.totauxDechiffres(id));

// Les 3 scrutateurs d'exemple envoient leur part
async function depouiller(id, scrutateurs) {
  for (const s of scrutateurs)
    await agirAvec(s, "deposerPart", id, await parts(id, cleExemple(s)));
}

// Fait une action avec un compte : agirAvec(adresse, "inscrire", id, feuille)
function agirAvec(compte, action, ...parametres) {
  utiliserCompte(compte);
  return contrat[action](...parametres);
}

describe("création", () => {
  test("une élection créée commence à zéro, avec le vote blanc ajouté", async () => {
    const { id, transaction } = await contrat.creerElection(versParametres(exempleTetouan()));
    expect(transaction).toMatch(/^0x[0-9a-f]{64}$/);
    expect(await lire(id)).toMatchObject({
      id: 7,
      etape: ETAPE.CREATION,
      candidats: ["Yassine A.", "Salma T.", "Omar B.", "Nadia K.", "Vote blanc"],
      nbCases: 5,
      nombreCles: 0,
      nombreInscrits: 0,
      admin: contrat.COMPTE_FICTIF,
    });
    expect(await contrat.listerElections()).toHaveLength(7);
  });

  test("le compte fictif est une adresse valide", () => {
    expect(verifierSaisie(exempleTetouan(), contrat.COMPTE_FICTIF, Date.now() / 1000)).toEqual({});
  });
});

describe("étapes de l'admin", () => {
  test.each([
    ["ouvrirInscriptions", CREATION, ETAPE.INSCRIPTIONS],
    ["fermerInscriptions", INSCRIPTIONS, ETAPE.VALIDATION],
    ["fermerVote", VOTE, ETAPE.DEPOUILLEMENT],
  ])("%s fait passer à l'étape suivante, une seule fois", async (action, id, etape) => {
    const { admin } = await lire(id);
    const prevenir = vi.fn();
    contrat.ecouter(prevenir);
    await agirAvec(admin, action, id);
    expect((await lire(id)).etape).toBe(etape);
    expect(prevenir).toHaveBeenCalledTimes(1);
    await expect(agirAvec(admin, action, id)).rejects.toThrow("MauvaiseEtape");
  });

  test("refuse d'ouvrir les inscriptions sans toutes les clés", async () => {
    const { id } = await contrat.creerElection(versParametres(exempleTetouan()));
    await expect(
      agirAvec(contrat.COMPTE_FICTIF, "ouvrirInscriptions", id),
    ).rejects.toThrow("ClesManquantes");
  });

  test("après la fin du vote, n'importe qui peut le fermer", async () => {
    const { finVote } = await lire(VOTE);
    await expect(agirAvec(INCONNU, "fermerVote", VOTE)).rejects.toThrow("VoteEncoreOuvert");
    vi.useFakeTimers({ toFake: ["Date"], now: finVote * 1000 });
    await agirAvec(INCONNU, "fermerVote", VOTE);
    expect((await lire(VOTE)).etape).toBe(ETAPE.DEPOUILLEMENT);
  });
});

test.each([
  ["publierCle", CREATION, [1n, 2n]],
  ["ouvrirInscriptions", CREATION],
  ["inscrire", INSCRIPTIONS, 5n],
  ["fermerInscriptions", INSCRIPTIONS],
  ["validerListe", VALIDATION],
  ["deposerPart", DEPOUILLEMENT],
])("%s est refusé à un compte sans rôle", async (action, id, parametre) => {
  await expect(agirAvec(INCONNU, action, id, parametre)).rejects.toThrow("NonAutorise");
});

describe("inscription", () => {
  test("refuse 0, une valeur trop grande et un doublon", async () => {
    const { agent } = await lire(INSCRIPTIONS);
    const inscrire = (feuille) => agirAvec(agent, "inscrire", INSCRIPTIONS, feuille);
    await expect(inscrire(0n)).rejects.toThrow("ParametresInvalides");
    await expect(inscrire(P)).rejects.toThrow("ParametresInvalides");
    await inscrire(5n);
    await expect(inscrire(5n)).rejects.toThrow("DejaInscrit");
    // Une liste avec un seul refus n'inscrit personne
    const liste = (feuilles) => agirAvec(agent, "inscrirePlusieurs", INSCRIPTIONS, feuilles);
    const avant = (await lire(INSCRIPTIONS)).nombreInscrits;
    await expect(liste([6n, 5n])).rejects.toThrow("DejaInscrit");
    await liste([6n, 7n]);
    expect((await lire(INSCRIPTIONS)).nombreInscrits).toBe(avant + 2);
    expect((await lire(INSCRIPTIONS)).nombreInscrits).toBe(11);
  });

  test("refuse un électeur après la fermeture", async () => {
    const { agent } = await lire(VALIDATION);
    await expect(agirAvec(agent, "inscrire", VALIDATION, 5n)).rejects.toThrow("MauvaiseEtape");
  });
});

test("la 2e validation ouvre le vote, et un responsable ne compte qu'une fois", async () => {
  const { responsables } = await lire(VALIDATION); // le premier a déjà validé
  await expect(agirAvec(responsables[0], "validerListe", VALIDATION)).rejects.toThrow("DejaFait");
  expect((await lire(VALIDATION)).etape).toBe(ETAPE.VALIDATION);
  await agirAvec(responsables[1], "validerListe", VALIDATION);
  expect((await lire(VALIDATION)).etape).toBe(ETAPE.VOTE);
});

describe("vote", () => {
  test("compte le vote dans la bonne case, et refuse le deuxième", async () => {
    const election = await lire(VOTE);
    const vote = { nullifier: 7n, bulletin: bulletin(1, election) };
    await contrat.envoyerVote(VOTE, vote);
    await expect(contrat.envoyerVote(VOTE, vote)).rejects.toThrow("DoubleVote");
    expect((await lire(VOTE)).nombreVotes).toBe(18);
    // Une case non utilisée reste vide, comme dans le vrai contrat
    expect((await lire(VOTE)).totaux[5]).toEqual(election.totaux[5]);

    await agirAvec(election.admin, "fermerVote", VOTE);
    await depouiller(VOTE, election.scrutateurs);
    expect(await voixDe(VOTE)).toEqual([5, 8, 2, 2, 1]); // 7 voix au départ dans la case 1
  });

  test("la date de début est comprise, la date de fin ne l'est pas", async () => {
    const election = await lire(VOTE);
    const { debutVote, finVote } = election;
    const voterLe = (secondes, nullifier) => {
      vi.useFakeTimers({ toFake: ["Date"], now: secondes * 1000 });
      return contrat.envoyerVote(VOTE, { nullifier, bulletin: bulletin(0, election) });
    };
    await expect(voterLe(debutVote - 1, 1n)).rejects.toThrow("VoteFerme");
    await voterLe(debutVote, 2n);
    await voterLe(finVote - 1, 3n);
    await expect(voterLe(finVote, 4n)).rejects.toThrow("VoteFerme");
  });
});

test("le résultat attend toutes les parts et refuse de faux chiffres", async () => {
  const { scrutateurs } = await lire(DEPOUILLEMENT);
  const publier = (voix) => contrat.publierResultat(DEPOUILLEMENT, voix);
  await depouiller(DEPOUILLEMENT, scrutateurs.slice(0, 2));
  await expect(contrat.deposerPart(DEPOUILLEMENT, [])).rejects.toThrow("DejaFait");
  await expect(contrat.totauxDechiffres(DEPOUILLEMENT)).rejects.toThrow("PartsManquantes");
  await expect(publier([17, 17, 2])).rejects.toThrow("PartsManquantes");
  await depouiller(DEPOUILLEMENT, scrutateurs.slice(2));
  await expect(publier([18, 16, 2])).rejects.toThrow("ResultatFaux");
  await expect(publier([17, 17, 3])).rejects.toThrow("ResultatFaux");
  await publier(await voixDe(DEPOUILLEMENT));
  expect(await lire(DEPOUILLEMENT)).toMatchObject({
    etape: ETAPE.RESULTAT,
    resultat: [17, 17, 2],
  });
});

test("une élection complète, de la création au résultat, avec 1 scrutateur et 3 votes", async () => {
  const p = versParametres({
    ...exempleTetouan(),
    scrutateurs: ["0x" + "5".repeat(40)],
  });
  p.debutVote = enSecondes(Date.now()) - 10;
  const { id } = await contrat.creerElection(p);
  const admin = contrat.COMPTE_FICTIF;

  const sk = 123n;
  await agirAvec(p.scrutateurs[0], "publierCle", id, clePublique(sk));
  await agirAvec(admin, "ouvrirInscriptions", id);
  for (const feuille of [11n, 12n, 13n, 14n]) await agirAvec(p.agent, "inscrire", id, feuille);
  await agirAvec(admin, "fermerInscriptions", id);
  await agirAvec(p.responsables[0], "validerListe", id);
  await agirAvec(p.responsables[2], "validerListe", id);
  for (const [nullifier, choix] of [[1n, 1], [2n, 4], [3n, 1]])
    await contrat.envoyerVote(id, { nullifier, bulletin: bulletin(choix, await lire(id)) });
  await agirAvec(admin, "fermerVote", id);
  await agirAvec(p.scrutateurs[0], "deposerPart", id, await parts(id, sk));
  await contrat.publierResultat(id, await voixDe(id));

  expect(await lire(id)).toMatchObject({
    etape: ETAPE.RESULTAT,
    resultat: [0, 2, 0, 0, 1],
    nombreVotes: 3,
    nombreInscrits: 4,
  });
});
