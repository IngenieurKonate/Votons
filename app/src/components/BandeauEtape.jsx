import { NOMS_ETAPES } from "../services/etapes";

export default function BandeauEtape({ etape }) {
  return (
    <ol className="etapes" aria-label="Étapes de l'élection">
      {NOMS_ETAPES.map((nom, i) => {
        const etat = i < etape ? "finie" : i === etape ? "actuelle" : "avenir";
        return (
          <li
            key={nom}
            className={`etape etape--${etat}`}
            aria-current={etat === "actuelle" ? "step" : undefined}
          >
            <span className="etape-numero" aria-hidden="true">
              {etat === "finie" ? "✓" : i + 1}
            </span>
            {nom}
            {etat === "finie" && <span className="masque">(terminée)</span>}
          </li>
        );
      })}
    </ol>
  );
}
