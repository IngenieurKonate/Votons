import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useOutletContext } from "react-router-dom";
import Bouton from "../components/Bouton";
import Champ from "../components/Champ";
import MessageErreur from "../components/MessageErreur";
import { dateComplete } from "../services/dates";
import { chercherVote } from "../services/elections";
import { RESEAU_VOULU, SEPOLIA } from "../services/reseaux";

// Cherche un vote avec son numéro de reçu. La page ne sait jamais qui a voté, ni pour qui.
export default function VerifierRecu() {
  const election = useOutletContext();
  // Le reçu donne son numéro sans passer par l'adresse de la page
  const [numero, setNumero] = useState(useLocation().state?.numero ?? "");
  const [etat, setEtat] = useState({});

  async function chercher(evenement) {
    evenement.preventDefault();
    setEtat({ enCours: true });
    try {
      setEtat({ vote: await chercherVote(numero.trim()) });
    } catch (erreur) {
      setEtat({ erreur: erreur.message });
    }
  }

  const { vote, erreur, enCours } = etat;
  const reponse = useRef(null);

  // La réponse peut arriver sous le bas de l'écran
  useEffect(() => reponse.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }), [vote]);
  const autreElection = vote && vote.idElection !== election.id;

  return (
    <>
      <title>{`Vérifier un reçu · ${election.nom}`}</title>
      <div className="pile">
        <h2>Vérifier un reçu</h2>
        <form className="carte pile" onSubmit={chercher}>
          <p>Le site cherche votre vote sur la blockchain. Il ne dira pas pour qui vous avez voté.</p>
          <Champ
            nom="Numéro du reçu"
            aide="Il commence par 0x. Vous l'avez reçu après votre vote."
            adresse
            value={numero}
            disabled={enCours}
            onChange={({ target }) => {
              setNumero(target.value);
              setEtat({});
            }}
          />
          <div>
            <Bouton type="submit" raison={numero.trim() ? undefined : "Collez votre numéro"} disabled={enCours}>
              Vérifier
            </Bouton>
          </div>
        </form>

        {enCours && (
          <div className="message suivi" role="status">
            <span className="suivi-rond" aria-hidden="true" />
            <strong>Recherche de votre vote</strong>
          </div>
        )}
        {erreur && <MessageErreur code={erreur} />}
        {autreElection && (
          <div className="message" role="status">
            <strong>Ce vote est enregistré dans une autre élection</strong>
            <Link to={`/elections/${vote.idElection}/verifier-un-recu`} state={{ numero }}>
              Vérifier dans « {vote.nomElection} »
            </Link>
          </div>
        )}
        {vote && !autreElection && (
          <section ref={reponse} className="carte recu recu--trouve pile" role="status">
            <div className="recu-titre">
              <img src="/votons_symbole.svg" alt="" width="56" height="56" />
              <h3>Votre vote est bien compté</h3>
            </div>
            <dl className="infos">
              <div>
                <dt>Élection</dt>
                <dd>{vote.nomElection}</dd>
              </div>
              <div>
                <dt>Date du vote</dt>
                <dd>{dateComplete(vote.date)}</dd>
              </div>
              <div>
                <dt>Bloc</dt>
                <dd>{vote.bloc}</dd>
              </div>
            </dl>
            <p>Le contrat a vérifié ce vote et l'a ajouté au total. Il ne connaît ni votre nom ni votre choix.</p>
            {RESEAU_VOULU === SEPOLIA && (
              <a href={`https://sepolia.etherscan.io/tx/${numero.trim()}`} target="_blank" rel="noreferrer">
                Voir sur Etherscan
              </a>
            )}
          </section>
        )}
      </div>
    </>
  );
}
