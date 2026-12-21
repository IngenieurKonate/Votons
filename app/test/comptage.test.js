import { beforeAll, describe, expect, test } from "vitest";
import { additionner, additionnerCles, calculerParts, chiffrerBulletin, creerCleScrutateur } from "../src/services/calculs";
import { ETAPES_COMPTAGE, verifierComptage } from "../src/services/comptage";

// 4 votes chiffrés pour de vrai, additionnés comme le contrat, et 3 scrutateurs
let election, donnees;
const lire = (d) => async () => d;

beforeAll(() => {
  const cles = [1, 2, 3].map(creerCleScrutateur);
  const pk = additionnerCles(cles.map((c) => c.pk));
  const texte = (x) => (Array.isArray(x) ? x.map(texte) : String(x));
  const votes = [0, 2, 0, 1].map((choix, i) => ({ nullifier: String(i + 1), bulletin: texte(chiffrerBulletin(choix, pk).bulletin) }));
  const totaux = Array.from({ length: 10 }, (_, i) =>
    i > 2
      ? ["0", "1", "0", "1"]
      : votes
          .map(({ bulletin }) => bulletin[i])
          .reduce((a, b) => texte([...additionner(a.slice(0, 2), b.slice(0, 2)), ...additionner(a.slice(2), b.slice(2))])),
  );
  election = { nbCases: 3, nombreVotes: 4, candidats: ["Awa", "Bilal", "Vote blanc"], scrutateurs: ["a", "b", "c"], totaux, resultat: [2, 1, 1] };
  donnees = { votes, parts: cles.map((c) => texte(calculerParts(c.sk, totaux))) };
});

describe("vérification du comptage", () => {
  test("un comptage juste passe les 4 étapes, dans l'ordre", async () => {
    const suivi = [];
    await verifierComptage(election, lire(donnees), (n) => suivi.push(n));
    expect(suivi).toEqual([1, 2, 3, 4]);
    expect(ETAPES_COMPTAGE).toHaveLength(4);
  });

  // Chaque triche doit être arrêtée, à la bonne étape
  test.each([
    ["des voix déplacées d'un candidat à un autre", 3, () => [{ ...election, resultat: [1, 2, 1] }, donnees]],
    ["un vote caché", 1, () => [election, { ...donnees, votes: donnees.votes.slice(1) }]],
    ["un électeur compté deux fois", 1, () => [election, { ...donnees, votes: donnees.votes.with(1, { ...donnees.votes[1], nullifier: "1" }) }]],
    ["un vote remplacé par un autre", 2, () => [election, { ...donnees, votes: donnees.votes.with(1, { ...donnees.votes[1], bulletin: donnees.votes[0].bulletin }) }]],
    ["un total du contrat modifié", 2, () => [{ ...election, totaux: election.totaux.with(0, election.totaux[1]) }, donnees]],
    ["une part manquante", 3, () => [election, { ...donnees, parts: donnees.parts.slice(1) }]],
    ["une part échangée", 3, () => [election, { ...donnees, parts: donnees.parts.with(0, donnees.parts[1]) }]],
  ])("arrête %s", async (_nom, etapesReussies, triche) => {
    const [e, d] = triche();
    let reussies = 0;
    await expect(verifierComptage(e, lire(d), (n) => (reussies = n))).rejects.toMatchObject({ message: "ComptageFaux", detail: expect.any(String) });
    expect(reussies).toBe(etapesReussies);
  });

  test("une panne de réseau n'est pas présentée comme une fraude", async () => {
    const panne = async () => { throw new Error("ReseauIndisponible"); };
    await expect(verifierComptage(election, panne)).rejects.toThrow("ReseauIndisponible");
  });
});
