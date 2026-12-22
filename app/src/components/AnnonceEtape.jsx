import { RESEAU_VOULU, SEPOLIA } from "../services/reseaux";

// Annonce l'étape que l'admin vient d'ouvrir ou de fermer : un cadenas qui s'ouvre (inscriptions
// ouvertes) ou se ferme (inscriptions ou vote fermés), et la phrase qui dit ce qui a changé.
export default function AnnonceEtape({ action, transaction }) {
  return (
    <div
      className={`message message--succes annonce ${action.ouvre ? "annonce--ouvre" : "annonce--ferme"}`}
      role="status"
    >
      <span className="annonce-icone" aria-hidden="true">
        <svg viewBox="-4 -8 56 56" width="42" height="42">
          <path className="annonce-anse" d="M15 22v-7a9 9 0 0 1 18 0v7" />
          <rect className="annonce-corps" x="10" y="21" width="28" height="21" rx="5" />
          <circle className="annonce-trou" cx="24" cy="31" r="3" />
        </svg>
      </span>
      <span>
        <strong className="annonce-titre">{action.annonce}</strong>
        {RESEAU_VOULU === SEPOLIA && transaction && (
          <a href={`https://sepolia.etherscan.io/tx/${transaction}`} target="_blank" rel="noreferrer">
            Voir sur Etherscan
          </a>
        )}
      </span>
    </div>
  );
}
