import { useId } from "react";

// Si `raison` est donnée, le bouton est grisé et la raison s'affiche à côté.
export default function Bouton({ raison, leger, children, ...reste }) {
  const id = useId();
  return (
    <span className="bouton-zone">
      <button
        type="button"
        {...reste}
        className={leger ? "bouton bouton--leger" : "bouton"}
        disabled={Boolean(raison) || reste.disabled}
        aria-describedby={raison ? id : undefined}
      >
        {children}
      </button>
      {raison && (
        <span id={id} className="bouton-raison">
          {raison}
        </span>
      )}
    </span>
  );
}
