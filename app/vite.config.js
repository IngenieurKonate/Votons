import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { circomlibjs: fileURLToPath(new URL("circomlibjs.js", import.meta.url)) },
  },
  // Le chiffrement est lent : un test peut dépasser les 5 secondes habituelles
  test: { testTimeout: 60_000 },
  server: {
    port: 5173,
    // Attend la fin de l'écriture d'un fichier. Sinon, le site peut le lire vide et rester blanc
    watch: { awaitWriteFinish: { stabilityThreshold: 100, pollInterval: 20 } },
  },
});
