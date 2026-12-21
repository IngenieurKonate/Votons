import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import Bouton from "../components/Bouton";
import CadreOfficiel from "../components/CadreOfficiel";
import Champ from "../components/Champ";
import SuiviTransaction from "../components/SuiviTransaction";
import { empreinteSecret } from "../services/calculs";
import { AWA } from "../services/donneesFictives";
import { AIDES_ESSAI, inscrire } from "../services/elections";
import { ETAPE } from "../services/etapes";
import { feuilleAgent } from "../services/inscription";
import { compter } from "../services/textes";
import { useAction } from "../services/useAction";

export default function Agent() {
  return (
    <CadreOfficiel chemin="agent">
      <Inscription />
    </CadreOfficiel>
  );
}

function Inscription() {
  const election = useOutletContext();
  const [cnie, setCnie] = useState("");
  const [code, setCode] = useState("");
  const { suivi, enCours, lancer } = useAction();

  let raison;
  if (election.etape < ETAPE.INSCRIPTIONS) raison = "Les inscriptions ne sont pas encore ouvertes";
  else if (election.etape > ETAPE.INSCRIPTIONS) raison = "Les inscriptions sont fermées";
  const ferme = Boolean(raison);
  if (!ferme && !(cnie.trim() && code.trim())) raison = "Remplissez les deux champs";

  async function envoyer(evenement) {
    evenement.preventDefault();
    // Le calcul se fait ici : le numéro de CNIE n'est jamais envoyé
    const reponse = await lancer(async () => inscrire(election.id, feuilleAgent(cnie, code)));
    if (reponse) {
      setCnie("");
      setCode("");
    }
  }

  return (
    <>
      <form className="carte pile" onSubmit={envoyer}>
        <p className="grand-nombre">{compter(election.nombreInscrits, "inscrit")}</p>
        <p>
          Vérifiez la carte d'identité, et que cette personne n'est pas déjà inscrite : le système
          ne peut pas le voir à votre place.
        </p>
        <Champ
          nom="Numéro de CNIE"
          aide="Il est effacé après l'inscription et n'est jamais envoyé."
          value={cnie}
          disabled={ferme || enCours}
          onChange={({ target }) => setCnie(target.value)}
        />
        <Champ
          nom="Code d'inscription"
          aide="L'électeur l'obtient sur sa page, en créant son secret."
          className="repere"
          inputMode="numeric"
          value={code}
          disabled={ferme || enCours}
          onChange={({ target }) => setCode(target.value)}
        />
        <div className="actions actions--debut">
          <Bouton type="submit" raison={raison} disabled={enCours}>
            Inscrire
          </Bouton>
          {AIDES_ESSAI && !ferme && (
            <Bouton
              leger
              disabled={enCours}
              onClick={() => {
                setCnie(AWA.cnie);
                setCode(String(empreinteSecret(AWA.secret)));
              }}
            >
              Remplir avec Awa
            </Bouton>
          )}
        </div>
      </form>
      <SuiviTransaction {...suivi} />
    </>
  );
}
