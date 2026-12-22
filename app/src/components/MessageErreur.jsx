import { messageErreur } from "../services/erreurs";

// `code` est le nom de l'erreur du contrat, par exemple "DoubleVote".
export default function MessageErreur({ code }) {
  return (
    <div className="message message--erreur" role="alert">
      <strong>Erreur</strong>
      {messageErreur(code)}
    </div>
  );
}
