import { createContext, useContext, useState } from "react";
import { createPortal } from "react-dom";
import { changerCompte, connecterMetaMask, revenirEssai, useSession } from "../services/compte";
import { AIDES_ESSAI } from "../services/elections";
import { abregerAdresse } from "../services/textes";
import MessageErreur from "./MessageErreur";

// L'endroit de l'en-tête où s'affiche le compte, donné par Cadre
export const PlaceDuCompte = createContext(null);

// Montre le compte utilisé dans l'en-tête et permet d'en changer. Une erreur s'affiche dans la page.
// `children` est ce qui s'affiche en mode essai, par exemple la liste des comptes.
export default function ChoixCompte({ children }) {
  const { mode, compte } = useSession();
  const { erreur, enCours, essayer } = useDemande();
  const place = useContext(PlaceDuCompte);

  // Sur Sepolia, sans compte connecté, le bouton de ComptePret suffit
  if (mode === "essai" && !AIDES_ESSAI) return null;

  const choix = (
    <div className="choix-compte">
      {mode === "essai" ? (
        <>
          {children}
          <button
            type="button"
            className="lien"
            disabled={enCours}
            onClick={() => essayer(connecterMetaMask)}
          >
            {enCours ? "Ouvrez MetaMask" : "Connecter MetaMask"}
          </button>
        </>
      ) : (
        <>
          {compte && (
            <span title={compte}>
              MetaMask <span className="repere">{abregerAdresse(compte)}</span>
            </span>
          )}
          {compte && (
            <button
              type="button"
              className="lien"
              disabled={enCours}
              onClick={() => essayer(changerCompte)}
            >
              Changer de compte
            </button>
          )}
          {AIDES_ESSAI && (
            <button type="button" className="lien" onClick={revenirEssai}>
              Comptes d'essai
            </button>
          )}
        </>
      )}
    </div>
  );

  return (
    <>
      {place && createPortal(choix, place)}
      {erreur && <MessageErreur code={erreur} />}
    </>
  );
}

// Suit une demande faite à MetaMask : en cours, puis réussie ou en erreur
export function useDemande() {
  const [etat, setEtat] = useState({});

  async function essayer(demande) {
    setEtat({ enCours: true });
    try {
      await demande();
      setEtat({});
    } catch (erreur) {
      setEtat({ erreur: erreur.message });
    }
  }

  return { ...etat, essayer };
}
