const path = require("path");
// Ajoute le dossier bin (circom.exe) au PATH pour cette execution
process.env.PATH = path.join(__dirname, "../../bin") + path.delimiter + process.env.PATH;
const { wasm } = require("circom_tester");
const { init } = require("../lib/votons");

const ROOT = path.join(__dirname, "../..");
const compile = (file) =>
  wasm(path.join(ROOT, "circuits", file), {
    include: path.join(ROOT, "node_modules"),
    output: path.join(ROOT, "build/tester"),
  });

// Renvoie true si le temoin se calcule (toutes les contraintes satisfaites), false sinon.
async function accepts(circuit, input) {
  try {
    const w = await circuit.calculateWitness(input, true);
    await circuit.checkConstraints(w);
    return true;
  } catch (e) {
    return false;
  }
}

// Copie profonde qui conserve les BigInt
const clone = (o) =>
  JSON.parse(
    JSON.stringify(o, (_, x) => (typeof x === "bigint" ? x.toString() + "n" : x)),
    (_, x) => (typeof x === "string" && /^\d+n$/.test(x) ? BigInt(x.slice(0, -1)) : x)
  );

module.exports = { init, compile, accepts, clone, ROOT };