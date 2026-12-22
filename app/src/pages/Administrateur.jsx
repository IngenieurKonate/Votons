import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import AnnonceEtape from "../components/AnnonceEtape";
import Bouton from "../components/Bouton";
import CadreOfficiel from "../components/CadreOfficiel";
import Confirmation from "../components/Confirmation";
import SuiviTransaction from "../components/SuiviTransaction";
import { actionsAdmin } from "../services/administration";
import { fermerInscriptions, fermerVote, ouvrirInscriptions } from "../services/elections";
import { ETAPE } from "../services/etapes";
import { compter } from "../services/textes";
import { useAction } from "../services/useAction";

const CONTRAT = { ouvrirInscriptions, fermerInscriptions, fermerVote };

// Les actions définitives demandent une confirmation
const AVERTISSEMENTS = {
  fermerInscriptions: (e) =>
    `La liste sera figée avec ${compter(e.nombreInscrits, "inscrit")}. Plus personne ne pourra être ajouté.`,
  fermerVote: (e) =>
    `${compter(e.nombreVotes, "vote")} sur ${compter(e.nombreInscrits, "inscrit")}. Plus personne ne pourra voter.`,
};

const PROCHAINE_ACTION = {
  [ETAPE.VALIDATION]: "Deux responsables doivent valider la liste. Le vote s'ouvrira tout seul.",
  [ETAPE.DEPOUILLEMENT]: "Les scrutateurs doivent envoyer leur part pour ouvrir le total.",
  [ETAPE.RESULTAT]: "L'élection est terminée. Le résultat est publié.",
};

export default function Administrateur() {
  const election = useOutletContext();
  const { suivi, enCours, lancer } = useAction();
  const [aConfirmer, setAConfirmer] = useState(null);
  // La dernière action réussie, annoncée sous les boutons
  const [annonce, setAnnonce] = useState(null);

  async function executer(action) {
    setAConfirmer(null);
    setAnnonce(null);
    if (await lancer(() => CONTRAT[action.nom](election.id))) setAnnonce(action);
  }

  return (
    <>
      <CadreOfficiel chemin="administrateur">
        <dl className="infos carte">
          <div>
            <dt>Clés des scrutateurs</dt>
            <dd>
              {election.nombreCles} / {election.scrutateurs.length}
            </dd>
          </div>
          <div>
            <dt>Inscrits</dt>
            <dd>{election.nombreInscrits}</dd>
          </div>
          <div>
            <dt>Validations</dt>
            <dd>{election.nombreValidations} / 2</dd>
          </div>
          <div>
            <dt>Votes reçus</dt>
            <dd>{election.nombreVotes}</dd>
          </div>
        </dl>

        <div className="carte pile">
          {PROCHAINE_ACTION[election.etape] && <p>{PROCHAINE_ACTION[election.etape]}</p>}
          <ul className="liste-actions">
            {actionsAdmin(election).map((action) => (
              <li key={action.nom}>
                {/* L'état est écrit dans le bouton : rien à lire à côté */}
                <Bouton
                  raison={action.raison}
                  disabled={enCours || action.statut !== "possible"}
                  onClick={() =>
                    AVERTISSEMENTS[action.nom] ? setAConfirmer(action) : executer(action)
                  }
                >
                  {action.statut === "fait" ? `✓ ${action.fait}` : action.titre}
                </Bouton>
              </li>
            ))}
          </ul>
        </div>
        {annonce && suivi.etat === "confirme" ? (
          <AnnonceEtape action={annonce} transaction={suivi.transaction} />
        ) : (
          <SuiviTransaction {...suivi} />
        )}
      </CadreOfficiel>

      {aConfirmer && (
        <Confirmation
          titre={`${aConfirmer.titre} ?`}
          bouton={aConfirmer.titre}
          onConfirmer={() => executer(aConfirmer)}
          onAnnuler={() => setAConfirmer(null)}
        >
          <p>{AVERTISSEMENTS[aConfirmer.nom](election)}</p>
          <p>Vous ne pourrez pas revenir en arrière.</p>
        </Confirmation>
      )}
    </>
  );
}
