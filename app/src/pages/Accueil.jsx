import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Chargement from "../components/Chargement";
import MessageErreur from "../components/MessageErreur";
import { periode } from "../services/dates";
import { useElections } from "../services/elections";
import { NOMS_ETAPES } from "../services/etapes";

// La liste reste ouverte quand on revient d'une élection, jusqu'au rechargement du site
let dejaOuverte = false;

export default function Accueil() {
  const { donnees: elections, erreur } = useElections();
  const [ouverte, setOuverte] = useState(dejaOuverte);
  const [aMontrer, setAMontrer] = useState(false); // vrai juste après un clic
  const liste = useRef(null);

  function basculer() {
    dejaOuverte = !ouverte;
    setOuverte(dejaOuverte);
    setAMontrer(dejaOuverte);
  }

  // Après le clic, la page descend si la liste dépasse le bas de l'écran. Une seule fois :
  // la liste est relue toutes les 4 secondes, et la page ne doit pas bouger toute seule.
  useEffect(() => {
    if (!aMontrer || !elections) return;
    liste.current.scrollIntoView({ block: "nearest", behavior: "smooth" });
    setAMontrer(false);
  }, [aMontrer, elections]);

  return (
    <>
      <title>Votons</title>
      <section className="ouverture">
        <div className="ouverture-texte">
          <h1>
            <span>Votez en secret.</span>
            <span className="compte">Vérifiez au grand jour.</span>
          </h1>
          <p>
            Chaque personne inscrite vote une seule fois. Personne ne sait pour qui vous avez voté.
            Et chacun peut vérifier le résultat.
          </p>
          <button
            type="button"
            className="bouton bouton--deroulant"
            aria-expanded={ouverte}
            aria-controls="liste-elections"
            onClick={basculer}
          >
            {ouverte ? "Masquer les élections" : "Voir les élections"}
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2.2" />
            </svg>
          </button>
        </div>
        <img className="ouverture-symbole" src="/votons_symbole.svg" alt="" />
      </section>

      <section id="liste-elections" ref={liste} aria-label="Les élections" hidden={!ouverte}>
        {erreur && <MessageErreur code={erreur} />}
        {!elections && !erreur && <Chargement>Chargement des élections</Chargement>}
        {elections?.length === 0 && <p>Aucune élection pour le moment.</p>}
        {elections?.length > 0 && (
          <ul className="elections">
            {elections.map((e) => (
              <li key={e.id} className="election">
                <Link to={`/elections/${e.id}`}>{e.nom}</Link>
                <span>Étape : {NOMS_ETAPES[e.etape]}</span>
                <span className="election-dates">Vote {periode(e.debutVote, e.finVote)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
