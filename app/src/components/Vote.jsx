import { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { dateComplete } from "../services/dates";
import { AWA } from "../services/donneesFictives";
import { AIDES_ESSAI } from "../services/elections";
import { messageErreur } from "../services/erreurs";
import { ETAPE } from "../services/etapes";
import { lireFichier, SECRET } from "../services/fichiers";
import { blocageDates, ETAPES_VOTE, voter } from "../services/vote";
import Bouton from "./Bouton";
import Champ from "./Champ";
import ChoixFichier from "./ChoixFichier";
import Confirmation from "./Confirmation";
import MessageErreur from "./MessageErreur";
import Portrait from "./Portrait";
import Recu from "./Recu";

// Formulaire de vote, puis reçu
export default function Vote() {
  const election = useOutletContext();
  const [secret, setSecret] = useState(null);
  const [erreurFichier, setErreurFichier] = useState();
  const [cnie, setCnie] = useState("");
  const [numeroCase, setNumeroCase] = useState(null);
  const [aConfirmer, setAConfirmer] = useState(false);
  const [avancement, setAvancement] = useState(null); // étape en cours, ou null
  const [erreur, setErreur] = useState(null);
  const [transaction, setTransaction] = useState(null);

  if (transaction) return <Recu election={election} transaction={transaction} />;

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
    try {
      const reponse = await voter(election, { secret, cnie, numeroCase }, setAvancement);
      setTransaction(reponse.transaction);
    } catch (e) {
      setErreur(e.message);
    }
    setAvancement(null);
  }

  let raison;
  if (secret === null) raison = "Chargez votre fichier secret";
  else if (!cnie.trim()) raison = "Écrivez votre numéro de CNIE";
  else if (numeroCase === null) raison = "Faites votre choix";

  return (
    <>
      <form
        className="carte pile"
        onSubmit={(evenement) => {
          evenement.preventDefault();
          setAConfirmer(true);
        }}
      >
        <p>Personne ne saura pour qui vous avez voté. Vous n'avez rien à payer.</p>
        <ChoixFichier
          nom="1. Mon fichier secret"
          lire={charger}
          charge={secret !== null}
          erreur={erreurFichier}
          disabled={enCours}
        />
        <Champ
          nom="2. Mon numéro de CNIE"
          aide="Il reste dans votre navigateur."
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

      {enCours && (
        <ol className="carte avancement" role="status">
          {ETAPES_VOTE.map((nom, i) => (
            <li key={nom} className={i > avancement ? "secondaire" : undefined}>
              {i < avancement && <span aria-hidden="true">✓</span>}
              {i === avancement && <span className="suivi-rond" aria-hidden="true" />}
              {i > avancement && <span aria-hidden="true">{i + 1}</span>}
              {nom}
            </li>
          ))}
        </ol>
      )}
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
