import { useState } from "react";
import Bouton from "./Bouton";

export default function Copier({ texte, children }) {
  const [copie, setCopie] = useState(false);

  async function copier() {
    try {
      await navigator.clipboard.writeText(texte);
      setCopie(true);
      setTimeout(() => setCopie(false), 2000);
    } catch {
      // Le navigateur refuse la copie : le texte reste affiché, on peut le sélectionner
    }
  }

  return (
    <Bouton leger onClick={copier}>
      {copie ? "Copié" : children}
    </Bouton>
  );
}
