// Les calculs communs retrouvent exactement shared/crypto/valeurs_de_test.json.
// Les contrats de Karamo et le site doivent aussi les retrouver (contrat d'interface, partie 7).
import { expect } from "chai";
import fs from "node:fs";
import { calculerRacine } from "../../shared/crypto/arbre.mjs";
import * as C from "../../shared/crypto/calculs.mjs";

const V = JSON.parse(fs.readFileSync(new URL("../../shared/crypto/valeurs_de_test.json", import.meta.url)));
const texte = (x) => (Array.isArray(x) ? x.map(texte) : String(x));

describe("Valeurs de test", () => {
  it("l'exemple de CNIE du contrat d'interface : « ab 123456 » donne 4702375052605404470", () => {
    expect(V.electeurs[0].cnieNombre).to.equal("4702375052605404470");
  });

  it("empreintes, feuilles, nullifiers et racine", async () => {
    for (const e of V.electeurs) {
      expect(String(C.encoderCnie(e.cnie))).to.equal(e.cnieNombre);
      expect(String(C.empreinteSecret(e.secret))).to.equal(e.empreinteSecret);
      expect(String(C.calculerFeuille(BigInt(e.cnieNombre), BigInt(e.empreinteSecret)))).to.equal(e.feuille);
      expect(String(C.calculerNullifier(e.secret, V.idElection))).to.equal(e.nullifier);
    }
    expect(String(await calculerRacine(V.electeurs.map((e) => e.feuille)))).to.equal(V.racine);
  });

  it("clés et bulletin chiffré", () => {
    V.scrutateurs.forEach((s) => expect(texte(C.clePublique(s.sk))).to.deep.equal(s.pk));
    expect(texte(C.additionnerCles(V.scrutateurs.map((s) => s.pk.map(BigInt))))).to.deep.equal(V.clePublique);
    const { bulletin } = C.chiffrerBulletin(V.vote.numeroCase, V.clePublique, V.vote.alea.map(BigInt));
    expect(texte(bulletin)).to.deep.equal(V.vote.bulletin);
  });
});
