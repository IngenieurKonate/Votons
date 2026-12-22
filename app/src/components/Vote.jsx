import { useRef, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { dateComplete } from "../services/dates";
import { AWA } from "../services/donneesFictives";
import { AIDES_ESSAI } from "../services/elections";
import { messageErreur } from "../services/erreurs";
import { ETAPE } from "../services/etapes";
import { lireFichier, SECRET } from "../services/fichiers";
import { blocageDates, voter } from "../services/vote";
import Bouton from "./Bouton";
import Champ from "./Champ";
import ChoixFichier from "./ChoixFichier";
import Confirmation from "./Confirmation";
import Depot from "./Depot";
import MessageErreur from "./MessageErreur";
import Portrait from "./Portrait";
import Recu from "./Recu";

// Temps laissé à l'animation : le ticket sort de l'urne, ou le bulletin refusé ressort
const animationReduite = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const pause = (ms) => new Promise((fin) => setTimeout(fin, animationReduite() ? 300 : ms));

// Formulaire de vote, puis l'urne pendant le calcul, puis le reçu
export default function Vote() {
  const election = useOutletContext();
  const [secret, setSecret] = useState(null);
  const [erreurFichier, setErreurFichier] = useState();
  const [cnie, setCnie] = useState("");
  const [numeroCase, setNumeroCase] = useState(null);
  const [aConfirmer, setAConfirmer] = useState(false);
  const [avancement, setAvancement] = useState(null); // étape en cours, ou null
  const [refus, setRefus] = useState(false);
  const finTicket = useRef(null);
  const [erreur, setErreur] = useState(null);
  const [transaction, setTransaction] = useState(null);

  if (transaction)
    return (
      <div className="recu-arrive">
        <Recu election={election} transaction={transaction} />
      </div>
    );

  const enCours = avancement !== null;
  const blocage = blocageDates(election, Date.now() / 1000);
  if (!enCours && (election.etape > ETAPE.VOTE || blocage === "apres"))
    return (
      <div className="message">
        <strong>Le vote est terminé</strong>
        <Link to="../resultat">Voir où en est le résultat</Link>
      </div>
    );
  if (blocage === "avant")
    return (
      <div className="message">
        <strong>Le vote n'est pas encore ouvert</strong>
        Il ouvre le {dateComplete(election.debutVote)}.
      </div>
    );

  function charger(texte) {
    setErreur(null);
    try {
      setSecret(lireFichier(SECRET, election, texte));
      setErreurFichier(undefined);
    } catch (e) {
      setSecret(null);
      setErreurFichier(messageErreur(e.message));
    }
  }

  async function confirmer() {
    setAConfirmer(false);
    setErreur(null);
    let commence = false;
    try {
      const reponse = await voter(election, { secret, cnie, numeroCase }, (n) => {
        commence = true;
        setAvancement(n);
      });
      // L'urne rend le ticket, puis le ticket grandit et devient le reçu (fin donnée par Depot)
      await new Promise((fin) => {
        finTicket.current = fin;
        setTimeout(fin, 6000); // au cas où l'animation ne finirait pas
      });
      setTransaction(reponse.transaction);
    } catch (e) {
      if (commence) {
        setRefus(true);
        await pause(1400);
        setRefus(false);
      }
      setErreur(e.message);
    }
    setAvancement(null);
  }

  let raison;
  if (secret === null) raison = "Chargez votre fichier secret";
  else if (!cnie.trim()) raison = "Écrivez votre numéro de CNIE";
  else if (numeroCase === null) raison = "Faites votre choix";

  if (enCours)
    return (
      <Depot
        candidat={election.candidats[numeroCase]}
        avancement={avancement}
        refus={refus}
        onTicketPret={() => finTicket.current?.()}
      />
    );

  return (
    <>
      <form
        className="carte pile"
        onSubmit={(evenement) => {
          evenement.preventDefault();
          setAConfirmer(true);
        }}
      >
        <ChoixFichier
          nom="1. Mon fichier secret"
          lire={charger}
          charge={secret !== null}
          erreur={erreurFichier}
          disabled={enCours}
        />
        <Champ
          nom="2. Mon numéro de CNIE"
          value={cnie}
          disabled={enCours}
          onChange={({ target }) => setCnie(target.value)}
        />
        {AIDES_ESSAI && (
          <div>
            <Bouton
              leger
              disabled={enCours}
              onClick={() => {
                setSecret(AWA.secret);
                setCnie(AWA.cnie);
                setErreurFichier(undefined);
              }}
            >
              Remplir avec Awa
            </Bouton>
          </div>
        )}
        <fieldset className="bulletin" disabled={enCours}>
          <legend>3. Mon choix</legend>
          {election.candidats.map((nom, i) => (
            <label key={nom}>
              <input
                type="radio"
                name="choix"
                checked={numeroCase === i}
                onChange={() => setNumeroCase(i)}
              />
              <Portrait nom={nom} />
              {nom}
            </label>
          ))}
        </fieldset>
        <Bouton type="submit" raison={raison} disabled={enCours}>
          Voter définitivement
        </Bouton>
      </form>

      {erreur && <MessageErreur code={erreur} />}

      {aConfirmer && (
        <Confirmation
          titre="Confirmer votre vote ?"
          bouton="Voter définitivement"
          onConfirmer={confirmer}
          onAnnuler={() => setAConfirmer(false)}
        >
          <p className="candidat">
            <Portrait nom={election.candidats[numeroCase]} />
            <span>
              Votre choix : <strong>{election.candidats[numeroCase]}</strong>
            </span>
          </p>
          <p>Vous ne pourrez pas le changer ensuite.</p>
        </Confirmation>
      )}
    </>
  );
}
