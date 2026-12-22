import { useEffect, useRef, useState } from "react";
import { ETAPES_VOTE } from "../services/vote";
import Portrait from "./Portrait";
// Le logo est gardé dans la page : il s'affiche même si le site ne répond plus à ce moment-là
import symbole from "/votons_symbole.svg?inline";

// Le vote en cours, dessiné en 3D CSS : le bulletin se plie et reçoit le sceau (chiffrement), tourne
// au-dessus de la fente (preuve), tombe dans l'urne (envoi), puis l'urne montre une coche et rend un
// ticket (vote accepté). En cas de refus, le bulletin ressort et l'urne montre une croix rouge.
// `avancement` : étape en cours de ETAPES_VOTE, ou sa longueur quand le vote est accepté.
const mouvementReduit = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export default function Depot({ candidat, avancement, refus, onTicketPret }) {
  const accepte = avancement >= ETAPES_VOTE.length;
  const carte = useRef(null);
  const ticket = useRef(null);
  const envol = useRef(null);
  const [envole, setEnvole] = useState(false);

  // Le vote accepté : une fois le ticket sorti (2,1 s), il quitte l'urne, grandit et prend la place
  // et la taille du reçu, pendant que l'urne s'efface. Le reçu s'affiche ensuite exactement là.
  useEffect(() => {
    if (!accepte || refus) return undefined;
    if (mouvementReduit()) {
      const minuterie = setTimeout(() => onTicketPret?.(), 300);
      return () => clearTimeout(minuterie);
    }
    const minuterie = setTimeout(() => {
      const c = carte.current.getBoundingClientRect();
      const t = ticket.current.getBoundingClientRect();
      setEnvole(true);
      const largeur = Math.min(640, c.width);
      const animation = envol.current.animate(
        [
          { left: `${t.left - c.left}px`, top: `${t.top - c.top}px`, width: `${t.width}px`, height: `${t.height}px`, borderRadius: "0 6px 6px 0" },
          { left: "0px", top: "0px", width: `${largeur}px`, height: "300px", borderRadius: "12px" },
        ],
        { duration: 750, easing: "cubic-bezier(0.5, 0, 0.2, 1)", fill: "forwards" },
      );
      animation.onfinish = () => onTicketPret?.();
    }, 2100);
    return () => clearTimeout(minuterie);
  }, [accepte, refus]);
  const classes = [
    "depot",
    avancement >= 1 && !refus && "depot--preuve",
    avancement >= 2 && !refus && "depot--envoi",
    accepte && !refus && "depot--accepte",
    refus && "depot--refus",
  ];
  const sceau = <img className="depot-sceau" src={symbole} alt="" width="44" height="44" />;

  return (
    <div ref={carte} className={`carte depot-carte ${envole ? "depot-carte--envol" : ""}`} role="status">
      {/* Le ticket qui grandit et devient le reçu */}
      <div ref={envol} className="depot-envol" aria-hidden="true">
        <img src={symbole} alt="" width="56" height="56" />
        <span />
      </div>
      <div className={classes.filter(Boolean).join(" ")} aria-hidden="true">
        <div className="depot-monde">
          <div className="depot-place">
            <div className="depot-flotte">
              <div className="depot-moitie depot-moitie--bas">
                <div className="depot-face depot-face--choix">
                  <Portrait nom={candidat} />
                  <span>{candidat}</span>
                </div>
                <div className="depot-face depot-face--arriere">{sceau}</div>
              </div>
              <div className="depot-moitie depot-moitie--haut">
                <div className="depot-face depot-face--lignes">
                  <span />
                  <span />
                </div>
                <div className="depot-face depot-face--dos">{sceau}</div>
              </div>
            </div>
          </div>

          <div className="depot-boite">
            <div className="depot-cote depot-cote--arriere" />
            <div className="depot-cote depot-cote--gauche" />
            <div className="depot-cote depot-cote--droite" />
            <div className="depot-cote depot-cote--dessus">
              <span className="depot-lumiere" />
              <span className="depot-fente" />
            </div>
            <div className="depot-cote depot-cote--avant">
              <svg className="depot-signe depot-signe--coche" viewBox="0 0 56 56" width="56" height="56">
                <circle cx="28" cy="28" r="26" />
                <path d="M16 29l8 8 16-17" />
              </svg>
              <svg className="depot-signe depot-signe--croix" viewBox="0 0 56 56" width="56" height="56">
                <circle cx="28" cy="28" r="26" />
                <path d="M19 19l18 18M37 19L19 37" />
              </svg>
              <span className="depot-sortie" />
              <div className="depot-ticket-masque">
                <div ref={ticket} className="depot-ticket">
                  <img src={symbole} alt="" width="18" height="18" />
                  <span />
                  <span />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <ol className="avancement avancement--ligne">
        {ETAPES_VOTE.map((nom, i) => (
          <li key={nom} className={i > avancement ? "secondaire" : undefined}>
            {i === avancement && refus && (
              <span className="avancement-refus" aria-hidden="true">
                ✕
              </span>
            )}
            {i < avancement && <span aria-hidden="true">✓</span>}
            {i === avancement && !refus && <span className="suivi-rond" aria-hidden="true" />}
            {i > avancement && <span aria-hidden="true">{i + 1}</span>}
            {nom}
          </li>
        ))}
      </ol>
    </div>
  );
}
