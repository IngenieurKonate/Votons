// Crée une preuve dans un fil séparé : la page reste fluide pendant les 10 à 30 secondes de calcul.
// Les fichiers .wasm et .zkey viennent de shared/zk/ (contrat d'interface, partie 5.3).
import * as snarkjs from "snarkjs";

const FICHIERS = {
  vote: {
    wasm: new URL("../../../shared/zk/vote.wasm", import.meta.url).href,
    zkey: new URL("../../../shared/zk/vote.zkey", import.meta.url).href,
  },
  decrypt: {
    wasm: new URL("../../../shared/zk/decrypt.wasm", import.meta.url).href,
    zkey: new URL("../../../shared/zk/decrypt.zkey", import.meta.url).href,
  },
};

self.onmessage = async ({ data: { numero, circuit, entree } }) => {
  try {
    const { wasm, zkey } = FICHIERS[circuit];
    const { proof, publicSignals } = await snarkjs.groth16.fullProve(entree, wasm, zkey);
    // snarkjs met lui-même les nombres de la preuve dans l'ordre attendu par Solidity
    const callData = await snarkjs.groth16.exportSolidityCallData(proof, publicSignals);
    self.postMessage({ numero, callData, publicSignals });
  } catch (erreur) {
    // Une entrée fausse (pas inscrit, deux cases...) rend la preuve impossible à créer
    self.postMessage({ numero, erreur: String(erreur?.message ?? erreur) });
  }
};
