import { useId } from "react";

// Lit un fichier sans l'envoyer. `lire` reçoit son texte, et son état s'affiche à côté.
// `principal` : le fichier est l'action de la page, avec un vrai bouton et sans titre.
// `petit` : un petit bouton sans titre, quand le fichier n'est qu'une autre façon de faire.
export default function ChoixFichier({ nom, lire, charge, erreur, petit, principal, ...reste }) {
  const id = useId();
  const seul = petit || principal; // le nom est dans le bouton
  let classe = "secondaire";
  if (erreur) classe = "champ-erreur";
  else if (charge) classe = "reussi";

  async function choisir({ target }) {
    const fichier = target.files[0];
    if (fichier) lire(await fichier.text());
    target.value = ""; // permet de rechoisir le même fichier
  }

  return (
    <div className="champ">
      {!seul && <strong>{nom}</strong>}
      <div className="champ-ligne">
        <input
          id={id}
          className="masque"
          type="file"
          accept=".json,application/json"
          aria-label={nom}
          aria-describedby={`${id}-etat`}
          onChange={choisir}
          {...reste}
        />
        <label className={`bouton ${principal ? "" : "bouton--leger"} ${petit ? "bouton--petit" : ""}`} htmlFor={id}>
          {seul ? nom : "Choisir le fichier"}
        </label>
        <span id={`${id}-etat`} role="status" className={classe}>
          {erreur ?? (charge ? "✓ Fichier chargé" : !seul && "Aucun fichier")}
        </span>
      </div>
    </div>
  );
}
