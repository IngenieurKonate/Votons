import { useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { DONNEES_FICTIVES, recommencer } from "../services/elections";
import { oublierPhotos } from "../services/photos";
import { PlaceDuCompte } from "./ChoixCompte";

function revenirAuDepart() {
  oublierPhotos();
  recommencer();
}

// Où mène « Retour » : d'une page d'une élection à l'élection, puis à la liste. Rien sur l'accueil.
function pagePrecedente(pathname) {
  const [, espace, election, suite] = pathname.match(/^(\/officiels)?(\/elections\/\d+)?(\/[^/]+)?\/?$/) ?? [];
  if (election && suite) return `${espace ?? ""}${election}`;
  if (election || (espace && suite)) return espace ?? "/";
  return null;
}

// Où mène le logo : d'une page de rôle (Agent, Résultat...) à la première page de l'élection,
// et de cette première page (ou de l'accueil d'un espace) à l'accueil du site
function pageDuLogo(pathname) {
  const [, espace, election, suite] = pathname.match(/^(\/officiels)?(\/elections\/\d+)?(\/[^/]+)?\/?$/) ?? [];
  if (election && suite) return `${espace ?? ""}${election}`;
  if (espace && suite) return espace;
  return "/";
}

// Ce qui entoure toutes les pages : en-tête, contenu, pied de page.
// `officiels` : l'espace des officiels. L'en-tête y montre le compte connecté.
export default function Cadre({ officiels = false }) {
  const { pathname } = useLocation();
  const retour = pagePrecedente(pathname);
  const [placeDuCompte, setPlaceDuCompte] = useState(null);
  // Le lien du bas change d'espace en restant sur la même élection
  const election = pathname.match(/\/elections\/\d+/)?.[0] ?? "";

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="site">
      <a className="evitement" href="#contenu">
        Aller au contenu
      </a>
      {DONNEES_FICTIVES && (
        <p className="exemple">
          Version en construction : les élections et les votes sont des essais.
          <button type="button" onClick={revenirAuDepart}>
            Revenir au départ
          </button>
        </p>
      )}
      <header className="entete">
        <div className="contenu">
          <Link className="entete-logo" to={pageDuLogo(pathname)}>
            <img src="/votons_logotype.svg" alt="Votons" width="134" height="40" />
            {officiels && <span className="etiquette">Officiels</span>}
          </Link>
          {officiels && <div ref={setPlaceDuCompte} />}
        </div>
      </header>
      <main id="contenu" tabIndex={-1}>
        <div className="contenu">
          <PlaceDuCompte value={placeDuCompte}>
            <Outlet />
          </PlaceDuCompte>
        </div>
      </main>
      <footer className="pied">
        <div className="contenu">
          {officiels ? (
            <Link to={election || "/"}>Espace électeurs</Link>
          ) : (
            <Link to={`/officiels${election}`}>Espace officiels</Link>
          )}
          {retour && <Link to={retour}>Retour</Link>}
        </div>
      </footer>
    </div>
  );
}
