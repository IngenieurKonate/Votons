import { useId, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { inscrirePlusieurs } from "../services/elections";
import { messageErreur } from "../services/erreurs";
import { cartesInscrites, lireListe, noterCartes, PAR_TRANSACTION } from "../services/inscription";
import { compter } from "../services/textes";
import { useAction } from "../services/useAction";
import Bouton from "./Bouton";
import ChoixFichier from "./ChoixFichier";
import SuiviTransaction from "./SuiviTransaction";

// Inscrit plusieurs électeurs d'un coup, à partir d'une liste collée ou d'un fichier
export default function InscriptionListe({ blocage }) {
  const election = useOutletContext();
  const [texte, setTexte] = useState("");
  const [fichier, setFichier] = useState(false); // la liste vient d'un fichier
  const { suivi, enCours, lancer } = useAction();
  // Combien d'électeurs l'envoi inscrit, pour le message de réussite
  const [nombreInscrits, setNombreInscrits] = useState(0);
  const id = useId();
  const { prets, problemes } = useMemo(
    () => lireListe(texte, election.feuilles, cartesInscrites(election.id)),
    [texte, election.feuilles, election.id],
  );
  const envois = Math.ceil(prets.length / PAR_TRANSACTION);

  async function envoyer(evenement) {
    evenement.preventDefault();
    setNombreInscrits(prets.length);
    const reponse = await lancer(async () => {
      let derniere;
      for (let i = 0; i < prets.length; i += PAR_TRANSACTION) {
        const groupe = prets.slice(i, i + PAR_TRANSACTION);
        derniere = await inscrirePlusieurs(election.id, groupe.map((e) => e.feuille));
        noterCartes(election.id, groupe.map((e) => e.numero));
      }
      return derniere;
    });
    // Les CNIE inscrites disparaissent de l'écran : il ne reste que les lignes à corriger
    if (reponse) {
      setTexte(problemes.map((p) => p.texte).join("\n"));
      setFichier(false);
    }
  }

  return (
    <>
      <form className="pile" onSubmit={envoyer}>
        <div className="champ">
          <div className="champ-titre">
            <label htmlFor={id}>La liste des électeurs</label>
            <ChoixFichier
              petit
              nom="Choisir un fichier"
              accept=".txt,.csv,text/plain,text/csv"
              lire={(contenu) => {
                setTexte(contenu);
                setFichier(true);
              }}
              charge={fichier}
              disabled={Boolean(blocage) || enCours}
            />
          </div>
          <textarea
            id={id}
            className="repere"
            rows={6}
            spellCheck={false}
            placeholder={"Une personne par ligne\nCNIE ; code\nAB123456 ; 2049066946751..."}
            value={texte}
            disabled={Boolean(blocage) || enCours}
            onChange={({ target }) => {
              setTexte(target.value);
              setFichier(false);
            }}
          />
        </div>
        {problemes.length > 0 && !enCours && (
          <div className="message message--erreur" role="alert">
            <strong>{compter(problemes.length, "ligne")} à corriger</strong>
            <ul className="lignes-fausses">
              {problemes.map(({ ligne, erreur }) => (
                <li key={ligne}>
                  Ligne {ligne} : {messageErreur(erreur)}
                </li>
              ))}
            </ul>
          </div>
        )}
        <Bouton
          type="submit"
          raison={!blocage && prets.length === 0 ? "Ajoutez une liste" : undefined}
          disabled={Boolean(blocage) || enCours}
        >
          {blocage ? blocage : prets.length === 0 ? "Inscrire la liste" : `Inscrire ${compter(prets.length, "électeur")}`}
        </Bouton>
        {envois > 1 && !enCours && (
          <p className="secondaire">
            {envois} envois de {PAR_TRANSACTION} électeurs au plus, chacun à confirmer.
          </p>
        )}
      </form>
      <SuiviTransaction
        {...suivi}
        titre={nombreInscrits === 1 ? "Inscription réussie" : `${nombreInscrits} électeurs inscrits`}
      />
    </>
  );
}
