// Demande une preuve au fil de calcul (preuve.worker.js), et la renvoie au format du contrat.
import {
  entreeCle,
  entreeDechiffrement,
  entreeVote,
  preuvePourContrat,
  versTexte,
} from "../../../shared/crypto/preuves.mjs";
import { calculerParts, G } from "./calculs";

let fil = null;
let dernierNumero = 0;
const enAttente = new Map();

// Un fichier de calcul qui ne se télécharge pas n'est pas une erreur de l'électeur
const codeErreur = (texte) =>
  /failed to fetch|networkerror|load failed/i.test(texte) ? "CalculIndisponible" : "PreuveImpossible";

function demander(circuit, entree) {
  fil ??= new Worker(new URL("./preuve.worker.js", import.meta.url), { type: "module" });
  fil.onmessage = ({ data }) => {
    const { resoudre, rejeter } = enAttente.get(data.numero);
    enAttente.delete(data.numero);
    if (data.erreur) rejeter(new Error(codeErreur(data.erreur), { cause: data.erreur }));
    else resoudre({ preuve: preuvePourContrat(data.callData), signaux: data.publicSignals });
  };
  // Le fil n'a pas pu se charger (site arrêté, connexion coupée) : sans cela, l'attente serait sans fin.
  // On l'oublie, pour en créer un nouveau au prochain essai.
  fil.onerror = () => {
    fil.terminate();
    fil = null;
    for (const { rejeter } of enAttente.values()) rejeter(new Error("CalculIndisponible"));
    enAttente.clear();
  };
  const numero = ++dernierNumero;
  return new Promise((resoudre, rejeter) => {
    enAttente.set(numero, { resoudre, rejeter });
    fil.postMessage({ numero, circuit, entree: versTexte(entree) });
  });
}

export { entreeVote };

export const prouverVote = (entree) => demander("vote", entree);

// À la création : le scrutateur prouve qu'il connaît la clé secrète de sa clé publique
export const prouverCle = (cle) => demander("decrypt", entreeCle(cle, G));

// Au dépouillement : ses 10 parts, et la preuve qu'elles sont justes
export async function prouverParts({ sk, pk }, totaux) {
  const D = calculerParts(sk, totaux);
  const A = totaux.map(([ax, ay]) => [ax, ay]);
  const { preuve } = await demander("decrypt", entreeDechiffrement({ sk, pk, A, D }));
  return { parts: D, preuve };
}
