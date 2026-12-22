// La carte d'électeur : le symbole du secret de l'électeur (la clé reste celle des scrutateurs).
// Elle flotte avec un reflet ; `retournee`, elle montre son dos, scellé du sceau Votons.
export default function CarteElecteur({ retournee }) {
  return (
    <div className={`carte-electeur ${retournee ? "carte-electeur--retournee" : ""}`} aria-hidden="true">
      <div className="carte-electeur-tourne">
        <div className="carte-electeur-face carte-electeur-face--avant">
          <svg viewBox="0 0 150 94" width="150" height="94">
            <rect className="carte-electeur-puce" x="14" y="34" width="22" height="17" rx="3" />
            <path className="carte-electeur-puce-traits" d="M14 42.5h22M25 34v17M20 34v6M30 45v6" />
            <rect className="carte-electeur-ligne" x="14" y="14" width="64" height="7" rx="3.5" />
            <rect className="carte-electeur-ligne carte-electeur-ligne--pale" x="46" y="37" width="58" height="5" rx="2.5" />
            <rect className="carte-electeur-ligne carte-electeur-ligne--pale" x="46" y="47" width="40" height="5" rx="2.5" />
            <rect className="carte-electeur-ligne carte-electeur-ligne--pale" x="14" y="68" width="90" height="5" rx="2.5" />
            <path className="carte-electeur-bouclier" d="M124 12l15 5v12c0 10-7 16-15 19-8-3-15-9-15-19V17z" />
            <path className="carte-electeur-coche" d="M117 29l5 5 9-10" />
          </svg>
          <span className="carte-electeur-reflet" />
        </div>
        <div className="carte-electeur-face carte-electeur-face--dos">
          <img src="/votons_symbole.svg" alt="" width="44" height="44" />
        </div>
      </div>
    </div>
  );
}
