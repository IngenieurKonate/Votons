// Version de circomlibjs pour le navigateur : seulement Poseidon et Baby Jubjub.
// La bibliothèque entière charge aussi des outils réservés à Node, qui bloquent la page.
// vite.config.js remplace « circomlibjs » par ce fichier, aussi pour shared/crypto/arbre.mjs.
export { default as buildBabyjub } from "../node_modules/circomlibjs/src/babyjub.js";
export { buildPoseidon } from "../node_modules/circomlibjs/src/poseidon_wasm.js";
