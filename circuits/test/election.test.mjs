// Une élection entière sans blockchain : 20 électeurs, 3 scrutateurs, 5 cases (4 candidats et le vote blanc).
// Chaque vote passe le circuit de vote, chaque part passe le circuit de déchiffrement, et le résultat est juste.
import { expect } from "chai";
import {
  additionner,
  additionnerCles,
  calculerFeuille,
  calculerParts,
  creerCleScrutateur,
  creerSecret,
  empreinteSecret,
  encoderCnie,
  NEUTRE,
  retirerParts,
  retrouverTotal,
} from "../../shared/crypto/calculs.mjs";
import { entreeDechiffrement, entreeVote } from "../../shared/crypto/preuves.mjs";
import { accepte, compiler } from "./outils.mjs";

// Addition case par case, comme le contrat, mais seulement sur les cases utilisées
const additionnerVotes = (bulletins, nbCases) =>
  Array.from({ length: 10 }, (_, i) =>
    i >= nbCases
      ? [...NEUTRE, ...NEUTRE]
      : bulletins.reduce(
          ([ax, ay, bx, by], b) => [...additionner([ax, ay], b[i].slice(0, 2)), ...additionner([bx, by], b[i].slice(2))],
          [...NEUTRE, ...NEUTRE],
        ),
  );

describe("Élection complète, sans blockchain", function () {
  this.timeout(1_800_000);

  it("20 votes, 3 scrutateurs : chaque preuve passe et le résultat est juste", async () => {
    const [vote, dechiffrement] = await Promise.all([compiler("vote.circom"), compiler("decrypt.circom")]);
    const nbCases = 5;
    const cles = [creerCleScrutateur(), creerCleScrutateur(), creerCleScrutateur()];
    const pk = additionnerCles(cles.map((c) => c.pk));
    const electeurs = Array.from({ length: 20 }, (_, i) => ({ cnie: `TT${100000 + i}`, secret: creerSecret() }));
    const feuilles = electeurs.map((e) => calculerFeuille(encoderCnie(e.cnie), empreinteSecret(e.secret)));

    const attendu = Array(nbCases).fill(0);
    const bulletins = [];
    const nullifiers = new Set();
    for (const [i, electeur] of electeurs.entries()) {
      const numeroCase = i % nbCases === 4 && i > 10 ? 1 : i % nbCases; // Salma T. gagne
      const e = await entreeVote({ ...electeur, idElection: 1n, feuilles, nbCases, pk, numeroCase });
      expect(await accepte(vote, e), `vote ${i}`).to.equal(true);
      nullifiers.add(e.nullifier);
      attendu[numeroCase]++;
      bulletins.push(e.bulletin);
    }
    expect(nullifiers.size).to.equal(20);

    const totaux = additionnerVotes(bulletins, nbCases);
    const A = totaux.map(([ax, ay]) => [ax, ay]);
    const parts = cles.map((c) => calculerParts(c.sk, totaux));
    for (const [k, c] of cles.entries())
      expect(await accepte(dechiffrement, entreeDechiffrement({ ...c, A, D: parts[k] })), `part ${k}`).to.equal(true);

    const voix = totaux
      .slice(0, nbCases)
      .map((total, i) => retrouverTotal(retirerParts(total, parts.map((p) => p[i])), 20));
    expect(voix).to.deep.equal(attendu);

    // Avec 2 parts sur 3, le total reste illisible
    expect(() => retrouverTotal(retirerParts(totaux[1], parts.slice(1).map((p) => p[1])), 20)).to.throw("ResultatFaux");
  });
});
