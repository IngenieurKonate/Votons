import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useOutletContext } from "react-router-dom";
import Bouton from "../components/Bouton";
import ChaineBlocs from "../components/ChaineBlocs";
import Champ from "../components/Champ";
import MessageErreur from "../components/MessageErreur";
import { dateComplete } from "../services/dates";
import { chercherVote } from "../services/elections";
import { RESEAU_VOULU, SEPOLIA } from "../services/reseaux";

// La recherche est souvent instantanée : on laisse aux blocs le temps de défiler
const mouvementReduit = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const pause = (ms) => new Promise((fin) => setTimeout(fin, mouvementReduit() ? 0 : ms));

// Cherche un vote avec son numéro de reçu. La page ne sait jamais qui a voté, ni pour qui.
export default function VerifierRecu() {
  const election = useOutletContext();
  // Le reçu donne son numéro sans passer par l'adresse de la page
  const [numero, setNumero] = useState(useLocation().state?.numero ?? "");
  const [etat, setEtat] = useState({});

  async function chercher(evenement) {
    evenement.preventDefault();
    setEtat({ enCours: true });
    const attente = pause(1800);
    try {
      const vote = await chercherVote(numero.trim());
      await attente;
      setEtat({ vote });
    } catch (erreur) {
      await attente;
      setEtat({ erreur: erreur.message });
    }
  }

  const { vote, erreur, enCours } = etat;
  const reponse = useRef(null);

  // La réponse peut arriver sous le bas de l'écran
  // Entre accolades : dans Chrome récent, scrollIntoView renvoie une promesse, que React prendrait
  // pour une fonction de nettoyage
  useEffect(() => {
    reponse.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [vote]);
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

        {(enCours || erreur || (vote && !autreElection)) && (
          <div className="carte chaine-carte">
            <ChaineBlocs etat={enCours ? "cherche" : vote ? "trouve" : "absent"} bloc={vote?.bloc} />
            {enCours && (
              <p className="secondaire" role="status">
                Recherche de votre vote…
              </p>
            )}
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
          <section ref={reponse} className="carte recu recu--trouve recu-arrive-tard pile" role="status">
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
