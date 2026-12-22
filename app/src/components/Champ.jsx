import { useId } from "react";

// Un champ avec son nom, une aide et son erreur. `avant` se place à gauche, `action` à droite.
export default function Champ({ nom, aide, erreur, adresse, avant, action, ...reste }) {
  const id = useId();
  const details = [aide && `${id}-aide`, erreur && `${id}-erreur`].filter(Boolean).join(" ");
  return (
    <div className="champ">
      <label htmlFor={id}>{nom}</label>
      {aide && (
        <span id={`${id}-aide`} className="secondaire">
          {aide}
        </span>
      )}
      <div className="champ-ligne">
        {avant}
        <input
          id={id}
          type="text"
          autoComplete="off"
          spellCheck={adresse ? false : undefined}
          className={adresse ? "repere" : undefined}
          placeholder={adresse ? "0x..." : undefined}
          aria-invalid={Boolean(erreur)}
          aria-describedby={details || undefined}
          {...reste}
        />
        {action}
      </div>
      {erreur && (
        <span id={`${id}-erreur`} className="champ-erreur">
          {erreur}
        </span>
      )}
    </div>
  );
}
