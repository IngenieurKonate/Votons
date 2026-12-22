import { useEffect, useState } from "react";

const mouvementReduit = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// Un nombre qui monte de 0 jusqu'à `valeur`, après `retard` secondes. Les lecteurs d'écran lisent
// directement la valeur finale.
export default function Compteur({ valeur, retard = 0, duree = 1 }) {
  const [affiche, setAffiche] = useState(() => (mouvementReduit() ? valeur : 0));

  useEffect(() => {
    if (mouvementReduit()) return setAffiche(valeur);
    let image;
    const debut = performance.now() + retard * 1000;
    const avancer = (maintenant) => {
      const t = Math.min(1, Math.max(0, (maintenant - debut) / (duree * 1000)));
      setAffiche(Math.round(valeur * (1 - (1 - t) ** 3)));
      if (t < 1) image = requestAnimationFrame(avancer);
    };
    image = requestAnimationFrame(avancer);
    return () => cancelAnimationFrame(image);
  }, [valeur, retard, duree]);

  return (
    <>
      <span aria-hidden="true">{affiche}</span>
      <span className="masque">{valeur}</span>
    </>
  );
}
