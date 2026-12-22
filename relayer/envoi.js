// Transmet un vote au contrat et paie les frais.
import { Contract, isError } from "ethers";
import { ABI_ELECTION, ABI_FACTORY } from "./abi.js";
import { demandeInvalide, ErreurRelayeur } from "./demande.js";

const ATTENTE_MAX = 120_000; // 2 minutes, un bloc de Sepolia prend environ 12 secondes

// `wallet` signe et paie. `factory` est l'adresse du contrat ElectionFactory.
export function creerEnvoi({ wallet, factory }) {
  const usine = new Contract(factory, ABI_FACTORY, wallet);
  const electionsConnues = new Set();
  const votesEnCours = new Map(); // "election nullifier" -> envoi en cours
  let file = Promise.resolve();
  let enAttente = 0; // transactions envoyées, pas encore dans un bloc
  let prochainNumero = 0;

  // Les transactions d'un wallet sont numérotées : 0, 1, 2... Tant que nos envois précédents
  // attendent un bloc, le réseau peut donner un numéro en retard : on garde le plus grand.
  async function choisirNumero() {
    const reseau = await wallet.provider.getTransactionCount(wallet.address, "pending");
    return enAttente > 0 ? Math.max(reseau, prochainNumero) : reseau;
  }

  // Les votes sont donc envoyés un par un
  function chacunSonTour(tache) {
    const resultat = file.then(tache);
    file = resultat.catch(() => {});
    return resultat;
  }

  async function verifierElection(election) {
    if (electionsConnues.has(election)) return;
    if (!(await usine.estElection(election))) throw demandeInvalide();
    electionsConnues.add(election);
  }

  async function transmettre({ election, preuve, nullifier, bulletin }) {
    await verifierElection(election);
    const { voter } = new Contract(election, ABI_ELECTION, wallet);
    const vote = [preuve, nullifier, bulletin];

    // Essai gratuit : si le contrat refuse, on s'arrête ici sans rien payer
    await voter.staticCall(...vote);
    try {
      const transaction = await chacunSonTour(async () => {
        const gas = await voter.estimateGas(...vote);
        const nonce = await choisirNumero();
        const envoyee = await voter(...vote, { nonce, gasLimit: (gas * 12n) / 10n }); // 20 % de marge
        prochainNumero = nonce + 1;
        enAttente++;
        return envoyee;
      });
      try {
        await transaction.wait(1, ATTENTE_MAX);
      } finally {
        enAttente--;
      }
      return transaction.hash;
    } catch (erreur) {
      // La situation a changé depuis l'essai. On le refait pour connaître la raison du refus
      if (isError(erreur, "CALL_EXCEPTION")) await voter.staticCall(...vote);
      throw erreur;
    }
  }

  return async function envoyer(demande) {
    // Le même vote envoyé deux fois en même temps : le second attend, puis le contrat le refuse
    const cle = `${demande.election} ${demande.nullifier}`;
    while (votesEnCours.has(cle)) await votesEnCours.get(cle).catch(() => {});

    const envoi = transmettre(demande);
    votesEnCours.set(cle, envoi);
    try {
      return await envoi;
    } catch (erreur) {
      if (isError(erreur, "CALL_EXCEPTION"))
        throw new ErreurRelayeur(409, erreur.revert?.name ?? "VoteRefuse");
      throw erreur; // réseau en panne ou plus d'ETH : le serveur répond 503
    } finally {
      votesEnCours.delete(cle);
    }
  };
}
