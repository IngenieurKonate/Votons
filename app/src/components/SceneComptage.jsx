import ColonnesResultat from "./ColonnesResultat";

// Le comptage raconté en images. `etape` : 0 les bulletins arrivent, 1 ils sont contrôlés,
// 2 ils s'additionnent dans l'urne fermée, 3 l'urne s'ouvre sur le résultat, 4 c'est fini.
const MAX_BULLETINS = 40; // au-delà, on n'en dessine pas plus
const [LARGEUR, HAUTEUR] = [28, 36]; // place d'un bulletin, en pixels

export default function SceneComptage({ election, etape, echec }) {
  const nombre = Math.min(election.nombreVotes, MAX_BULLETINS);
  const colonnes = Math.min(10, Math.ceil(Math.sqrt(nombre * 2.5)));
  const lignes = Math.ceil(nombre / colonnes);

  return (
    <div className={`scene scene--${etape} ${echec ? "scene--echec" : ""}`} aria-hidden="true">
      {Array.from({ length: nombre }, (_, i) => {
        const ligne = Math.floor(i / colonnes);
        const surLaLigne = Math.min(colonnes, nombre - ligne * colonnes);
        return (
          <span
            key={i}
            className="bulletin-dessin"
            style={{
              "--x": `${((i % colonnes) - (surLaLigne - 1) / 2) * LARGEUR}px`,
              "--y": `${(ligne - (lignes - 1) / 2) * HAUTEUR}px`,
              "--retard": `${(i / nombre) * 600}ms`,
            }}
          />
        );
      })}
      <svg className="urne" viewBox="0 0 96 80" width="120" height="100">
        <rect x="4" y="20" width="88" height="56" rx="8" fill="var(--nuit)" />
        <rect x="30" y="28" width="36" height="5" rx="2.5" fill="var(--porcelaine)" />
        <rect x="39" y="50" width="18" height="14" rx="3" fill="var(--porcelaine)" />
        <path d="M43 50v-4a5 5 0 0 1 10 0v4" fill="none" stroke="var(--porcelaine)" strokeWidth="3" />
      </svg>
      <ColonnesResultat election={election} />
    </div>
  );
}
