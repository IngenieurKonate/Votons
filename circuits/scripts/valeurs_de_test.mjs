// Écrit shared/crypto/valeurs_de_test.json (contrat d'interface, partie 7) : des entrées fictives fixes
// et les résultats attendus. Les circuits, les contrats et le site doivent retrouver exactement ces valeurs.
// Commande :  node circuits/scripts/valeurs_de_test.mjs
import fs from "node:fs";
import path from "node:path";
import { calculerRacine } from "../../shared/crypto/arbre.mjs";
import * as C from "../../shared/crypto/calculs.mjs";
import { versTexte } from "../../shared/crypto/preuves.mjs";
import { RACINE } from "./compiler.mjs";

// Awa et deux autres électeurs. Des secrets fixes, jamais à utiliser pour de vrai.
const electeurs = [
  { cnie: "ab 123456", secret: 20261219n },
  { cnie: "CD234567", secret: 31415926n },
  { cnie: "EF345678", secret: 27182818n },
].map((e) => {
  const cnie = C.encoderCnie(e.cnie);
  const empreinte = C.empreinteSecret(e.secret);
  return { ...e, cnieNombre: cnie, empreinte, feuille: C.calculerFeuille(cnie, empreinte) };
});

const sk = [123456789n, 987654321n, 555555555n];
const pks = sk.map(C.clePublique);
const pk = C.additionnerCles(pks);
const idElection = 1n;
const alea = [11n, 12n, 13n, 14n, 15n, 16n, 17n, 18n, 19n, 20n];
const { bulletin } = C.chiffrerBulletin(1, pk, alea); // Awa vote pour Salma T. (case 1)

const valeurs = {
  explication:
    "Valeurs fictives et résultats attendus. Les secrets ne servent qu'aux tests. Nombres en texte décimal.",
  electeurs: electeurs.map(({ cnie, cnieNombre, secret, empreinte, feuille }) => ({
    cnie,
    cnieNombre,
    secret,
    empreinteSecret: empreinte,
    feuille,
    nullifier: C.calculerNullifier(secret, idElection),
  })),
  idElection,
  racine: await calculerRacine(electeurs.map((e) => e.feuille)),
  racineVide: await calculerRacine([]),
  scrutateurs: sk.map((s, i) => ({ sk: s, pk: pks[i] })),
  clePublique: pk,
  vote: { numeroCase: 1, alea, bulletin },
};

const fichier = path.join(RACINE, "shared/crypto/valeurs_de_test.json");
fs.writeFileSync(fichier, JSON.stringify(versTexte(valeurs), null, 2) + "\n");
console.log(`Écrit : ${path.relative(RACINE, fichier)}`);
