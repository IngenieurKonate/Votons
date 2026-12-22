import { useOutletContext } from "react-router-dom";
import Compteur from "../components/Compteur";
import Portrait from "../components/Portrait";
import VerifierComptage from "../components/VerifierComptage";
import { DONNEES_FICTIVES } from "../services/elections";
import { ETAPE, NOMS_ETAPES } from "../services/etapes";
import { preparerResultat } from "../services/resultat";
import { compter } from "../services/textes";

const LISTE = new Intl.ListFormat("fr-FR");

export default function Resultat() {
  const election = useOutletContext();

  return (
    <>
      <title>{`Résultat · ${election.nom}`}</title>
      {election.etape === ETAPE.RESULTAT ? (
        <div className="pile">
          <Publie election={election} />
          {!DONNEES_FICTIVES && <VerifierComptage election={election} />}
        </div>
      ) : (
        <div className="pile">
          <h2>Résultat</h2>
          <div className="message">
            <strong>Le résultat n'est pas encore publié</strong>
            L'élection est à l'étape {NOMS_ETAPES[election.etape]}, avec{" "}
            {compter(election.nombreVotes, "vote")} pour le moment. Personne ne peut voir de
            résultat avant la fin.
          </div>
        </div>
      )}
    </>
  );
}

function Publie({ election }) {
  const { total, lignes, enTete } = preparerResultat(election);

  let phrase = `${enTete[0]} arrive en tête`;
  if (enTete.length === 0) phrase = "Aucun candidat n'a reçu de voix";
  if (enTete.length > 1) phrase = `Égalité entre ${LISTE.format(enTete)} : pas de gagnant`;

  // Les lignes arrivent de la plus petite à la plus grande, puis le gagnant est annoncé
  const PAS = 0.35;
  const retardDe = (i) => (lignes.length - 1 - i) * PAS;
  const annonce = (lignes.length - 1) * PAS + 1.1;

  return (
    <div className="carte pile resultat" style={{ "--annonce": `${annonce}s` }}>
      <h2>Résultat publié</h2>
      <p className="grand-nombre resultat-phrase">{phrase}</p>
      <table className="voix">
        <thead className="masque">
          <tr>
            <th>Candidat</th>
            <td />
            <th>Voix</th>
            <th>Pourcentage</th>
          </tr>
        </thead>
        <tbody>
          {lignes.map(({ nom, voix, part, pourcentage }, i) => (
            <tr key={nom} className="resultat-ligne" style={{ "--retard": `${retardDe(i)}s` }}>
              <th scope="row">
                <span className="candidat">
                  <Portrait nom={nom} />
                  {nom}
                </span>
              </th>
              <td className="voix-barre" aria-hidden="true">
                <span>
                  <span style={{ width: `${part * 100}%` }} />
                </span>
              </td>
              <td className="voix-nombre">
                <Compteur valeur={voix} retard={retardDe(i)} />
              </td>
              <td className="voix-nombre resultat-pourcentage">{pourcentage}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="secondaire">
        {compter(total, "vote")} sur {compter(election.nombreInscrits, "inscrit")}.
      </p>
    </div>
  );
}
