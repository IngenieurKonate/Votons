// La blockchain pendant la recherche d'un reçu : les blocs défilent sous la loupe, puis s'arrêtent.
// `etat` : "cherche", "trouve" (le bloc du vote s'allume, avec son numéro) ou "absent" (croix rouge).
const VOISINS = [-3, -2, -1, 0, 1, 2, 3];

export default function ChaineBlocs({ etat, bloc }) {
  const arrete = etat !== "cherche";
  return (
    <div className={`chaine chaine--${etat}`} aria-hidden="true">
      <svg className="chaine-loupe" viewBox="0 0 40 40" width="40" height="40">
        <circle cx="17" cy="17" r="11" />
        <path d="M25 25l10 10" />
      </svg>
      <div className="chaine-fenetre">
        {arrete ? (
          <div className="chaine-piste chaine-piste--arretee">
            {VOISINS.map((d) => (
              <Bloc key={d} centre={d === 0} numero={etat === "trouve" && bloc !== undefined ? Number(bloc) + d : null} etat={etat} />
            ))}
          </div>
        ) : (
          <div className="chaine-piste chaine-piste--defile">
            {[...VOISINS, ...VOISINS].map((d, i) => (
              <Bloc key={i} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Bloc({ centre, numero, etat }) {
  return (
    <div className={`chaine-bloc ${centre ? `chaine-bloc--${etat}` : ""}`}>
      <span className="chaine-cube">
        {centre && etat === "trouve" && <span className="chaine-signe">✓</span>}
        {centre && etat === "absent" && <span className="chaine-signe">✕</span>}
      </span>
      <span className="chaine-numero repere">{numero ?? ""}</span>
    </div>
  );
}
