import { messageErreur } from "../services/erreurs";
import Bouton from "./Bouton";

// `code` est le nom de l'erreur du contrat, par exemple "DoubleVote".
// `reessayer` : ce que fait le bouton « Réessayer », montré seulement quand le réseau ne répond pas.
export default function MessageErreur({ code, reessayer }) {
  return (
    <div className="message message--erreur" role="alert">
      <strong>Erreur</strong>
      {messageErreur(code)}
      {reessayer && code === "ReseauIndisponible" && (
        <div className="message-action">
          <Bouton onClick={reessayer}>Réessayer</Bouton>
        </div>
      )}
    </div>
  );
}
