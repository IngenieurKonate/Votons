// Réseaux Ethereum utilisés par Votons, avec ce que MetaMask demande pour les ajouter.
export const LOCAL = 31337;
export const SEPOLIA = 11155111;

const ETH = { name: "Ether", symbol: "ETH", decimals: 18 };

export const RESEAUX = {
  [LOCAL]: {
    nom: "le réseau local",
    relecture: 4000, // millisecondes entre deux relectures
    ajout: {
      chainName: "Votons local",
      rpcUrls: ["http://127.0.0.1:8545"],
      nativeCurrency: ETH,
    },
  },
  [SEPOLIA]: {
    nom: "Sepolia",
    relecture: 12_000, // Sepolia ajoute un bloc toutes les 12 secondes environ
    // Contrat public qui fait plusieurs lectures en une seule demande (multicall3.com)
    lecturesGroupees: "0xcA11bde05977b3631167028862bE2a173976CA11",
    secours: "https://sepolia.drpc.org", // quand PublicNode ne répond pas
    // Garde tous les anciens événements et reçus : PublicNode les efface après environ 33 heures
    historique: "https://sepolia.gateway.tenderly.co",
    ajout: {
      chainName: "Sepolia",
      rpcUrls: ["https://ethereum-sepolia-rpc.publicnode.com"],
      nativeCurrency: ETH,
      blockExplorerUrls: ["https://sepolia.etherscan.io"],
    },
  },
};

// Réseau sur lequel le site travaille. Se change dans app/.env
export const RESEAU_VOULU = Number(import.meta.env.VITE_RESEAU || SEPOLIA);
