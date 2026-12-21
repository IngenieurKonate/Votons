import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import Bouton from "../components/Bouton";
import CadreOfficiel from "../components/CadreOfficiel";
import Confirmation from "../components/Confirmation";
import ListeInscrits from "../components/ListeInscrits";
import SuiviTransaction from "../components/SuiviTransaction";
import { useCompte } from "../services/compte";
import { validerListe } from "../services/elections";
import { ETAPE } from "../services/etapes";
import { compter } from "../services/textes";
import { useAction } from "../services/useAction";

export default function Responsable() {
  return (
    <CadreOfficiel chemin="responsable">
      <Validation />
    </CadreOfficiel>
  );
}

function Validation() {
  const election = useOutletContext();
  const compte = useCompte();
  const [aConfirmer, setAConfirmer] = useState(false);
  const { suivi, enCours, lancer } = useAction();

  // Quand il n'y a rien à valider, le bouton dit lui-même pourquoi
  let blocage;
  if (election.etape < ETAPE.VALIDATION) blocage = "Inscriptions en cours";
  else if (election.etape > ETAPE.VALIDATION) blocage = "La liste est déjà validée";
  else if (election.valides.includes(compte)) blocage = "Vous avez déjà validé";

  return (
    <>
      <section className="carte validation">
        <ul className="validations" aria-label="Validations">
          {election.responsables.map((adresse, i) => {
            const fait = election.valides.includes(adresse);
            return (
              <li key={adresse} className={fait ? "validation--faite" : undefined}>
                <strong>
                  Responsable {i + 1}
                  {adresse === compte && " (vous)"}
                </strong>
                <span>{fait ? "✓ A validé" : "En attente"}</span>
              </li>
            );
          })}
        </ul>
        <Bouton disabled={Boolean(blocage) || enCours} onClick={() => setAConfirmer(true)}>
          {blocage ?? "Valider la liste"}
        </Bouton>
      </section>
      <SuiviTransaction {...suivi} />

      <section className="carte pile" aria-labelledby="titre-inscrits">
        <div className="titre-ligne">
          <h3 id="titre-inscrits">Les inscrits</h3>
          <span className="grand-nombre">{election.nombreInscrits}</span>
        </div>
        {election.nombreInscrits === 0 ? (
          <p className="secondaire">Personne n'est encore inscrit.</p>
        ) : (
          <ListeInscrits election={election} />
        )}
      </section>

      {aConfirmer && (
        <Confirmation
          titre="Valider la liste ?"
          bouton="Valider la liste"
          onConfirmer={() => {
            setAConfirmer(false);
            lancer(() => validerListe(election.id));
          }}
          onAnnuler={() => setAConfirmer(false)}
        >
          <p>
            Vous confirmez une liste de {compter(election.nombreInscrits, "inscrit")}. À la
            deuxième validation, le vote s'ouvre et la liste ne peut plus changer.
          </p>
        </Confirmation>
      )}
    </>
  );
}
