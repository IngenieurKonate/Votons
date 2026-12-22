import { useState } from "react";

// Lance une action du contrat et suit son état, pour <SuiviTransaction {...suivi} />.
// `lancer` renvoie la réponse de l'action, ou rien si elle a échoué.
export function useAction() {
  const [suivi, setSuivi] = useState({});

  async function lancer(action) {
    setSuivi({ etat: "enCours" });
    try {
      const reponse = await action();
      setSuivi({ etat: "confirme", transaction: reponse.transaction });
      return reponse;
    } catch (erreur) {
      setSuivi({ etat: "erreur", erreur: erreur.message });
      return undefined;
    }
  }

  return { suivi, enCours: suivi.etat === "enCours", lancer };
}
