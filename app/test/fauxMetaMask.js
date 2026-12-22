// Imite l'extension MetaMask. `refus` associe une méthode à l'erreur qu'elle doit donner.
export class FauxMetaMask {
  isMetaMask = true;
  ecouteurs = {};
  demandes = [];
  refus = {};

  constructor({ comptes = [], reseau = 11155111, reseauxConnus = [1, 11155111] } = {}) {
    Object.assign(this, { comptes, reseau, reseauxConnus, acceptes: [] });
  }

  on(evenement, fonction) {
    this.ecouteurs[evenement] = fonction;
  }

  async request({ method, params }) {
    this.demandes.push(method);
    if (this.refus[method]) throw this.refus[method];
    switch (method) {
      case "eth_requestAccounts":
      case "wallet_requestPermissions":
        this.acceptes = this.comptes;
        return this.acceptes;
      case "eth_accounts":
        return this.acceptes;
      case "eth_chainId":
        return "0x" + this.reseau.toString(16);
      case "wallet_switchEthereumChain": {
        const reseau = Number(params[0].chainId);
        if (!this.reseauxConnus.includes(reseau)) throw { code: 4902 };
        this.reseau = reseau;
        return null;
      }
      case "wallet_addEthereumChain":
        this.reseau = Number(params[0].chainId);
        this.reseauxConnus.push(this.reseau);
        return null;
      default:
        throw { code: -32601 };
    }
  }
}

// Fenêtre de navigateur minimale, avec les wallets installés qui s'annoncent (EIP-6963)
export function fausseFenetre(wallets = {}, ethereum) {
  const fenetre = new EventTarget();
  fenetre.ethereum = ethereum;
  const memoire = new Map();
  fenetre.sessionStorage = {
    getItem: (cle) => memoire.get(cle) ?? null,
    setItem: (cle, valeur) => memoire.set(cle, valeur),
    removeItem: (cle) => memoire.delete(cle),
  };
  fenetre.addEventListener("eip6963:requestProvider", () => {
    for (const [rdns, provider] of Object.entries(wallets)) {
      const annonce = new Event("eip6963:announceProvider");
      annonce.detail = { info: { rdns }, provider };
      fenetre.dispatchEvent(annonce);
    }
  });
  return fenetre;
}
