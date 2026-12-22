import { useEffect, useState } from "react";
import { dateComplete } from "../services/dates";
import { DONNEES_FICTIVES, lireBlocsInscription, lireDateBloc } from "../services/elections";
import { abreger } from "../services/textes";

const PAR_PAGE = 10;

// Les inscrits, page par page. Le nom n'y est pas : la blockchain ne contient que des empreintes.
export default function ListeInscrits({ election }) {
  const [page, setPage] = useState(0);
  const { feuilles } = election;
  const debut = page * PAR_PAGE;
  const visibles = feuilles.slice(debut, debut + PAR_PAGE);
  const dates = useDates(election, visibles);

  return (
    <div className="pile">
      <table className="inscrits">
        <thead>
          <tr>
            <th>N°</th>
            <th>Électeur</th>
            {!DONNEES_FICTIVES && <th>Inscrit le</th>}
          </tr>
        </thead>
        <tbody>
          {visibles.map((feuille, i) => (
            <tr key={feuille}>
              <td className="secondaire">{debut + i + 1}</td>
              <td className="repere" title={feuille}>
                {abreger(feuille)}
              </td>
              {!DONNEES_FICTIVES && <td>{dates[feuille] ? dateComplete(dates[feuille]) : "…"}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      {feuilles.length > PAR_PAGE && (
        <nav className="pages" aria-label="Pages de la liste">
          <button type="button" className="lien" disabled={page === 0} onClick={() => setPage(page - 1)}>
            Précédent
          </button>
          <span role="status">
            {debut + 1} à {debut + visibles.length} sur {feuilles.length}
          </span>
          <button
            type="button"
            className="lien"
            disabled={debut + PAR_PAGE >= feuilles.length}
            onClick={() => setPage(page + 1)}
          >
            Suivant
          </button>
        </nav>
      )}
    </div>
  );
}

// Dates des lignes affichées seulement : une grande liste demanderait trop de lectures.
// Si le réseau ne répond pas, la liste reste lisible sans les dates.
function useDates(election, visibles) {
  const [blocs, setBlocs] = useState({}); // feuille -> bloc
  const [dates, setDates] = useState({}); // feuille -> date
  const nombre = election.feuilles.length;
  const cle = visibles.map((f) => blocs[f]).join();

  useEffect(() => {
    if (DONNEES_FICTIVES || nombre === 0) return;
    lireBlocsInscription(election).then(setBlocs, () => {});
  }, [election.adresse, nombre]);

  useEffect(() => {
    const connues = visibles.filter((f) => blocs[f] !== undefined);
    Promise.all(connues.map(async (f) => [f, await lireDateBloc(blocs[f])])).then(
      (lues) => setDates((avant) => ({ ...avant, ...Object.fromEntries(lues) })),
      () => {},
    );
  }, [cle]);

  return dates;
}
