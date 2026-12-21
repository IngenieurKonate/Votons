import { ETAPE } from "../services/etapes";
import ColonnesResultat from "./ColonnesResultat";

// Le total des votes dans un coffre : une serrure par scrutateur. L'état des serrures est celui de la
// blockchain. Le coffre s'ouvre quand toutes les parts sont là : personne ne peut l'ouvrir seul.
// `clef` : "prete", la clé attend dans la serrure du compte ; true, elle tourne le temps de créer la preuve.
export default function Coffre({ election, compte, clef }) {
  const { scrutateurs, cles, parts, etape } = election;
  const ouvert = scrutateurs.every((s) => parts[s]);
  const etatDe = (s) => (parts[s] ? "ouverte" : cles[s] ? "fermee" : "vide");

  return (
    <>
      <div className={`coffre ${ouvert ? "coffre--ouvert" : ""}`} aria-hidden="true">
        <div className="coffre-caisse">
          <div className="coffre-interieur">
            {etape === ETAPE.RESULTAT ? <ColonnesResultat election={election} /> : <Bulletins />}
          </div>
          <div className="coffre-porte">
            {scrutateurs.map((s, i) => (
              <div key={s} className={`serrure serrure--${etatDe(s)} ${s === compte ? "serrure--moi" : ""}`}>
                <span>{s === compte ? "Vous" : `Scrutateur ${i + 1}`}</span>
                <svg viewBox="0 0 64 64" width="64" height="64">
                  <circle className="serrure-anneau" cx="32" cy="32" r="29" />
                  <g className="serrure-trou">
                    <circle cx="32" cy="27" r="7" />
                    <path d="M29 31h6l3 15H26z" />
                  </g>
                  <path className="serrure-coche" d="M20 33l8 8 16-17" />
                </svg>
                {s === compte && clef && <Clef tourne={clef === true} />}
              </div>
            ))}
          </div>
        </div>
      </div>
      <ul className="masque" aria-label="Scrutateurs">
        {scrutateurs.map((s, i) => (
          <li key={s}>
            Scrutateur {i + 1} : {{ ouverte: "serrure ouverte", fermee: "serrure fermée", vide: "clé attendue" }[etatDe(s)]}
          </li>
        ))}
      </ul>
    </>
  );
}

const Clef = ({ tourne }) => (
  <svg className={`clef ${tourne ? "clef--tourne" : ""}`} viewBox="0 0 32 84" width="32" height="84">
    <path d="M13 0h6v50h-6zM19 4h8v6h-8zM19 15h6v6h-6z" />
    <path fillRule="evenodd" d="M16 48a17 17 0 1 0 0 34 17 17 0 0 0 0-34zm0 9a8 8 0 1 1 0 16 8 8 0 0 1 0-16z" />
  </svg>
);

const Bulletins = () => (
  <svg viewBox="0 0 120 90" width="140" height="105">
    {[-14, 10, 0].map((angle, i) => (
      <g key={angle} transform={`rotate(${angle} 60 ${70 - i * 4})`}>
        <rect x="38" y={14 + i * 4} width="44" height="58" rx="5" fill="var(--blanc)" stroke="var(--nuit)" strokeWidth="2" />
        <path d={`M47 ${28 + i * 4}h26M47 ${38 + i * 4}h18`} stroke="var(--brume)" strokeWidth="3" strokeLinecap="round" />
      </g>
    ))}
  </svg>
);
