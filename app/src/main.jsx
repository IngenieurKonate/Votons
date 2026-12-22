import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/mona-sans/wdth.css";
import "@fontsource/monaspace-neon/latin-400.css";
import "./styles/marque.css";
import "./styles/site.css";

// Chargé à part : les outils de calcul demandent un instant, et la page affiche
// l'écran de chargement en attendant (index.html).
const [{ default: App }, { reprendre }] = await Promise.all([
  import("./App"),
  import("./services/compte"),
]);

reprendre();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
