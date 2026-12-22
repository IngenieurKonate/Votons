// L'attente d'une transaction : le bulletin entre dans le bloc du milieu, le bloc se ferme,
// puis la chaîne avance et le bloc suivant prend sa place.
const PAS = 64;

export default function AjoutBloc() {
  return (
    <svg className="ajout" viewBox="0 0 208 84" width="208" height="84" aria-hidden="true">
      <g className="ajout-chaine">
        {[-2, -1, 0, 1, 2].map((n) => (
          <g key={n} transform={`translate(${104 + n * PAS} 58)`}>
            <path className="ajout-lien" d="M22 0h20" />
            <rect className="ajout-vide" x="-20" y="-20" width="40" height="40" rx="8" />
            {n <= 0 && (
              <g className={n === 0 ? "ajout-ferme" : undefined}>
                <rect className="ajout-plein" x="-21" y="-21" width="42" height="42" rx="8" />
                <path className="ajout-coche" d="M-8 0l6 6 11-12" />
              </g>
            )}
          </g>
        ))}
      </g>
      <g className="ajout-bulletin">
        <rect x="93" y="4" width="22" height="26" rx="3" />
        <path d="M98 12h12M98 18h8" />
      </g>
    </svg>
  );
}
