import { Link } from "react-router-dom";
import Copier from "./Copier";
// Le logo est gardé dans la page : il s'affiche même si le site ne répond plus à ce moment-là
import symbole from "/votons_symbole.svg?inline";

// Le reçu prouve que le vote est enregistré. Il ne dit jamais pour qui.
export default function Recu({ election, transaction }) {
  return (
    <section className="carte recu pile" role="status">
      <div className="recu-titre">
        <img src={symbole} alt="" width="56" height="56" />
        <h3>Votre vote est compté</h3>
      </div>
      <dl className="pile">
        <div>
          <dt className="secondaire">Numéro du reçu</dt>
          <dd className="repere">{transaction}</dd>
        </div>
        <div>
          <dt className="secondaire">Élection</dt>
          <dd>{election.nom}</dd>
        </div>
      </dl>
      <p>Gardez ce numéro. Il prouve que votre vote est enregistré, sans dire pour qui.</p>
      <div className="actions actions--debut">
        <Copier texte={transaction}>Copier le numéro</Copier>
        <Link to="../verifier-un-recu" state={{ numero: transaction }}>
          Vérifier ce reçu
        </Link>
      </div>
    </section>
  );
}
