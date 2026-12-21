import { BrowserRouter, Route, Routes } from "react-router-dom";
import Cadre from "./components/Cadre";
import CadreElection from "./components/CadreElection";
import Accueil from "./pages/Accueil";
import Administrateur from "./pages/Administrateur";
import Agent from "./pages/Agent";
import Composants from "./pages/Composants";
import CreerElection from "./pages/CreerElection";
import Electeur from "./pages/Electeur";
import ElectionOfficiels from "./pages/ElectionOfficiels";
import EspaceOfficiels from "./pages/EspaceOfficiels";
import Introuvable from "./pages/Introuvable";
import PageElection from "./pages/PageElection";
import Responsable from "./pages/Responsable";
import Resultat from "./pages/Resultat";
import Scrutateur from "./pages/Scrutateur";
import VerifierRecu from "./pages/VerifierRecu";

// Deux espaces : les électeurs à la racine, sans MetaMask, et les officiels sous /officiels.
// Les séparer rend le site plus clair, mais ne protège rien : c'est le contrat qui contrôle les rôles.
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Cadre />}>
          <Route index element={<Accueil />} />
          <Route path="elections/:id" element={<CadreElection />}>
            <Route index element={<PageElection />} />
            <Route path="electeur" element={<Electeur />} />
            <Route path="resultat" element={<Resultat />} />
            <Route path="verifier-un-recu" element={<VerifierRecu />} />
          </Route>
          {import.meta.env.DEV && <Route path="composants" element={<Composants />} />}
          <Route path="*" element={<Introuvable />} />
        </Route>

        <Route path="officiels" element={<Cadre officiels />}>
          <Route index element={<EspaceOfficiels />} />
          <Route path="creer-une-election" element={<CreerElection />} />
          <Route path="elections/:id" element={<CadreElection officiels />}>
            <Route index element={<ElectionOfficiels />} />
            <Route path="administrateur" element={<Administrateur />} />
            <Route path="agent" element={<Agent />} />
            <Route path="responsable" element={<Responsable />} />
            <Route path="scrutateur" element={<Scrutateur />} />
          </Route>
          <Route path="*" element={<Introuvable />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
