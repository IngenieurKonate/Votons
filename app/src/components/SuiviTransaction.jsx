import { RESEAU_VOULU, SEPOLIA } from "../services/reseaux";
import AjoutBloc from "./AjoutBloc";
import MessageErreur from "./MessageErreur";

// `etat` vaut "enCours", "confirme" ou "erreur". Sans état, rien ne s'affiche.
// `titre` dit ce qui a réussi (« Inscription réussie ») ; sans lui, « Action réussie ».
export default function SuiviTransaction({ etat, transaction, reseau = RESEAU_VOULU, erreur, titre }) {
  if (!etat) return null;
  if (etat === "erreur") return <MessageErreur code={erreur} />;

  return (
    <div
      className={`message suivi ${etat === "confirme" ? "message--succes" : "suivi--attente"}`}
      role="status"
    >
      {etat === "enCours" ? (
        <>
          <AjoutBloc />
          <span>
            <strong>Ajout à la blockchain…</strong>
            Si MetaMask s'ouvre, confirmez l'action. Elle prend ensuite quelques secondes.
          </span>
        </>
      ) : (
        <>
          <svg className="suivi-coche" viewBox="0 0 22 22" aria-hidden="true">
            <circle cx="11" cy="11" r="11" fill="var(--succes)" />
            <path d="M6 11.5l3.3 3.3L16 8" fill="none" stroke="#fff" strokeWidth="2.2" />
          </svg>
          <span>
            <strong>{titre ?? "Action réussie"}</strong>
            {reseau === SEPOLIA && transaction && (
              <a
                href={`https://sepolia.etherscan.io/tx/${transaction}`}
                target="_blank"
                rel="noreferrer"
              >
                Voir sur Etherscan
              </a>
            )}
          </span>
        </>
      )}
    </div>
  );
}
