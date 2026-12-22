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
                <div className="serrure-dessin">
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

// La clé vue de trois quarts : elle arrive de devant, s'enfonce dans le trou (sa pointe passe
// derrière la porte), puis tourne sur elle-même autour de sa longueur, comme une vraie clé
const Clef = ({ tourne }) => (
  <span className="clef-axe">
    <span className="clef-glisse">
      <svg className={`clef ${tourne ? "clef--tourne" : ""}`} viewBox="0 0 84 30" width="84" height="30">
        <path
          fillRule="evenodd"
          d="M13 2a13 13 0 1 0 0 26 13 13 0 0 0 0-26zm0 8a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM25 12h59v6H25zM58 18h6v7h-6zM70 18h6v5h-6z"
        />
      </svg>
    </span>
  </span>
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
