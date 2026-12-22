// Réseaux Ethereum utilisés par Votons, avec ce que MetaMask demande pour les ajouter.
export const LOCAL = 31337;
export const SEPOLIA = 11155111;

const ETH = { name: "Ether", symbol: "ETH", decimals: 18 };

export const RESEAUX = {
  [LOCAL]: {
    nom: "le réseau local",
    ajout: {
      chainName: "Votons local",
      rpcUrls: ["http://127.0.0.1:8545"],
      nativeCurrency: ETH,
    },
  },
  [SEPOLIA]: {
    nom: "Sepolia",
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
