import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import Bouton from "../components/Bouton";
import CadreOfficiel from "../components/CadreOfficiel";
import Champ from "../components/Champ";
import InscriptionListe from "../components/InscriptionListe";
import SuiviTransaction from "../components/SuiviTransaction";
import { empreinteSecret, encoderCnie } from "../services/calculs";
import { AWA } from "../services/donneesFictives";
import { AIDES_ESSAI, inscrire } from "../services/elections";
import { ETAPE } from "../services/etapes";
import { feuilleAgent, noterCartes } from "../services/inscription";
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
  const [enListe, setEnListe] = useState(false);

  let blocage;
  if (election.etape < ETAPE.INSCRIPTIONS) blocage = "Inscriptions pas encore ouvertes";
  else if (election.etape > ETAPE.INSCRIPTIONS) blocage = "Inscriptions fermées";

  return (
    <div className="carte pile">
      <p className="grand-nombre">{compter(election.nombreInscrits, "inscrit")}</p>
      <p>
        Vérifiez la carte d'identité, et que la personne n'est pas déjà inscrite.
      </p>
      <div className="onglets" role="radiogroup" aria-label="Façon d'inscrire">
        {["Un électeur", "Une liste"].map((nom, i) => (
          <label key={nom}>
            <input
              type="radio"
              name="facon"
              className="masque"
              checked={enListe === Boolean(i)}
              onChange={() => setEnListe(Boolean(i))}
            />
            {nom}
          </label>
        ))}
      </div>
      {enListe ? <InscriptionListe blocage={blocage} /> : <InscriptionSimple blocage={blocage} />}
    </div>
  );
}

function InscriptionSimple({ blocage }) {
  const election = useOutletContext();
  const [cnie, setCnie] = useState("");
  const [code, setCode] = useState("");
  const { suivi, enCours, lancer } = useAction();

  let raison;
  const ferme = Boolean(blocage);
  if (!ferme && !(cnie.trim() && code.trim())) raison = "Remplissez les deux champs";

  async function envoyer(evenement) {
    evenement.preventDefault();
    // Le calcul se fait ici : le numéro de CNIE n'est jamais envoyé
    const reponse = await lancer(async () => inscrire(election.id, feuilleAgent(cnie, code)));
    if (reponse) {
      noterCartes(election.id, [String(encoderCnie(cnie))]);
      setCnie("");
      setCode("");
    }
  }

  return (
    <>
      <form className="pile" onSubmit={envoyer}>
        <Champ
          nom="Numéro de CNIE"
          placeholder="Exemple : AB123456"
          value={cnie}
          disabled={ferme || enCours}
          onChange={({ target }) => setCnie(target.value)}
        />
        <Champ
          nom="Code d'inscription"
          placeholder="Le code donné par l'électeur"
          className="repere"
          inputMode="numeric"
          value={code}
          disabled={ferme || enCours}
          onChange={({ target }) => setCode(target.value)}
        />
        <div className="actions actions--debut">
          <Bouton type="submit" raison={raison} disabled={ferme || enCours}>
            {blocage ?? "Inscrire"}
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
      <SuiviTransaction {...suivi} titre="Inscription réussie" />
    </>
  );
}
