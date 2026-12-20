// Configuration Hardhat de la partie blockchain de Votons (contrats, tests, déploiement).
// On lance toutes les commandes Hardhat depuis ce dossier : cd blockchain, puis npx hardhat ...

require("@nomicfoundation/hardhat-toolbox");

// Lit blockchain/.env s'il existe (jamais envoyé sur GitHub). Modèle : blockchain/.env.example
require("dotenv").config({ path: `${__dirname}/.env`, quiet: true });

const { SEPOLIA_URL, CLE_PRIVEE_DEPLOIEMENT } = process.env;

// Réseaux toujours disponibles : la blockchain intégrée (tests) et le nœud local (npx hardhat node).
const networks = {
  hardhat: { chainId: 31337 },
  localhost: { url: "http://127.0.0.1:8545", chainId: 31337 },
};

// Sepolia n'existe que si les deux variables sont remplies dans blockchain/.env.
if (SEPOLIA_URL && CLE_PRIVEE_DEPLOIEMENT) {
  networks.sepolia = {
    url: SEPOLIA_URL,
    accounts: [CLE_PRIVEE_DEPLOIEMENT],
    chainId: 11155111,
  };
}

module.exports = {
  solidity: {
    version: "0.8.28",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts",
  },
  networks,
  mocha: {
    // Les tests calculent aussi avec circomlibjs (Poseidon, Baby Jubjub) : on leur laisse 2 minutes.
    timeout: 120000,
  },
};
