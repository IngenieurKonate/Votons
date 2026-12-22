import { useEffect, useId, useRef } from "react";
import Bouton from "./Bouton";

// Fenêtre qui demande de confirmer une action définitive. Échap ou « Annuler » la ferme.
export default function Confirmation({ titre, children, bouton, onConfirmer, onAnnuler }) {
  const fenetre = useRef(null);
  const id = useId();

  useEffect(() => {
    const element = fenetre.current;
    element.showModal();
    return () => element.close();
  }, []);

  return (
    <dialog
      ref={fenetre}
      className="confirmation"
      aria-labelledby={id}
      onCancel={(evenement) => {
        evenement.preventDefault();
        onAnnuler();
      }}
    >
      <div className="pile">
        <h2 id={id}>{titre}</h2>
        {children}
        <div className="actions">
          <Bouton leger onClick={onAnnuler}>
            Annuler
          </Bouton>
          <Bouton onClick={onConfirmer}>{bouton}</Bouton>
        </div>
      </div>
    </dialog>
  );
}
