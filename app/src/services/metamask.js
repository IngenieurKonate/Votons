// Échanges avec l'extension MetaMask. Elle ne donne que des adresses publiques :
// les clés privées restent dans l'extension, et chaque demande doit y être acceptée.
import { RESEAUX } from "./reseaux";

const ATTENTE_ANNONCE = 300; // millisecondes

// Quand plusieurs wallets sont installés, chacun s'annonce avec son nom (norme EIP-6963).
// On choisit MetaMask, même si un autre a pris la place `window.ethereum`.
export async function trouverMetaMask(fenetre = globalThis.window) {
  let trouve;
  const annonce = ({ detail }) => {
    if (detail?.info?.rdns === "io.metamask") trouve = detail.provider;
  };
  fenetre.addEventListener("eip6963:announceProvider", annonce);
  fenetre.dispatchEvent(new Event("eip6963:requestProvider"));
  if (!trouve) await new Promise((fin) => setTimeout(fin, ATTENTE_ANNONCE));
  fenetre.removeEventListener("eip6963:announceProvider", annonce);

  trouve ??= fenetre.ethereum?.isMetaMask ? fenetre.ethereum : undefined;
  if (!trouve) throw new Error("MetaMaskAbsent");
  return trouve;
}

// Codes d'erreur de MetaMask -> erreurs de Votons
const ERREURS = {
  4001: "DemandeRefusee",
  "-32002": "DemandeEnAttente", // une fenêtre MetaMask est déjà ouverte
};

async function demander(fournisseur, method, params) {
  try {
    return await fournisseur.request(params ? { method, params } : { method });
  } catch (erreur) {
    throw new Error(ERREURS[erreur.code] ?? "ErreurMetaMask", { cause: erreur });
  }
}

// Ouvre MetaMask pour demander l'accès. Les comptes déjà acceptés reviennent sans fenêtre.
export const demanderComptes = (fournisseur) => demander(fournisseur, "eth_requestAccounts");

// Comptes déjà acceptés, sans jamais ouvrir MetaMask
export const lireComptes = (fournisseur) => demander(fournisseur, "eth_accounts");

// Ouvre MetaMask pour choisir à nouveau les comptes montrés au site
export async function choisirComptes(fournisseur) {
  await demander(fournisseur, "wallet_requestPermissions", [{ eth_accounts: {} }]);
  return lireComptes(fournisseur);
}

export const lireReseau = async (fournisseur) =>
  Number(await demander(fournisseur, "eth_chainId"));

// Demande à MetaMask de changer de réseau, et de l'ajouter s'il ne le connaît pas
export async function changerReseau(fournisseur, reseau) {
  const chainId = "0x" + reseau.toString(16);
  try {
    await demander(fournisseur, "wallet_switchEthereumChain", [{ chainId }]);
  } catch (erreur) {
    const code = erreur.cause?.data?.originalError?.code ?? erreur.cause?.code;
    if (code !== 4902) throw erreur;
    await demander(fournisseur, "wallet_addEthereumChain", [
      { chainId, ...RESEAUX[reseau].ajout },
    ]);
  }
}
