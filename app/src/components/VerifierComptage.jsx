import { useState } from "react";
import { ETAPES_COMPTAGE, verifierComptage } from "../services/comptage";
import { lireVotesEtParts } from "../services/elections";
import { compter } from "../services/textes";
import Bouton from "./Bouton";
import MessageErreur from "./MessageErreur";
import SceneComptage from "./SceneComptage";

const DUREE_ETAPE = 1500; // le calcul est presque immédiat : on laisse le temps de voir chaque étape
const FIN = ETAPES_COMPTAGE.length;

// Refait le comptage dans le navigateur, et le montre
export default function VerifierComptage({ election }) {
  const [etat, setEtat] = useState(null); // { etape, erreur }

  async function verifier() {
    setEtat({ etape: 0 });
    try {
      await verifierComptage(election, lireVotesEtParts, (etape) => setEtat({ etape }), DUREE_ETAPE);
    } catch (erreur) {
      setEtat(({ etape }) => ({ etape, erreur }));
    }
  }

  const { etape, erreur } = etat ?? {};
  const exact = etape === FIN;
  const enCours = etat && !erreur && !exact;

  return (
    <section className="carte comptage" aria-labelledby="titre-comptage">
      <h2 id="titre-comptage">Vérifier le comptage</h2>
      {!etat && <p className="secondaire">Recomptez tous les votes vous-même, sans en ouvrir un seul.</p>}
      {etat && <SceneComptage election={election} etape={etape} echec={Boolean(erreur)} />}

      {enCours && (
        <div className="comptage-phrase" role="status">
          <p key={etape}>{ETAPES_COMPTAGE[etape]}</p>
          <span className="points" aria-hidden="true">
            {ETAPES_COMPTAGE.map((nom, i) => (
              <span key={nom} className={i <= etape ? "point--fait" : undefined} />
            ))}
          </span>
        </div>
      )}
      {exact && (
        <div className="comptage-phrase" role="status">
          <p className="comptage-exact">
            <svg viewBox="0 0 22 22" width="20" height="20" aria-hidden="true">
              <circle cx="11" cy="11" r="11" fill="var(--succes)" />
              <path d="M6 11.5l3.3 3.3L16 8" fill="none" stroke="#fff" strokeWidth="2.2" />
            </svg>
            {compter(election.nombreVotes, "vote")} recomptés, même résultat
          </p>
        </div>
      )}
      {erreur?.message === "ComptageFaux" && (
        <div className="message message--erreur" role="alert">
          <strong>Le comptage ne correspond pas</strong>
          {erreur.detail}
        </div>
      )}
      {erreur && erreur.message !== "ComptageFaux" && <MessageErreur code={erreur.message} />}

      {!etat && <Bouton onClick={verifier}>Vérifier le comptage</Bouton>}
      {etat && !enCours && (
        <button type="button" className="lien" onClick={verifier}>
          Recommencer
        </button>
      )}
    </section>
  );
}
