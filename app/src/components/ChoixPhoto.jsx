import { useState } from "react";
import { messageErreur } from "../services/erreurs";
import { reduirePhoto } from "../services/image";
import Portrait from "./Portrait";

// Portrait cliquable : ouvre les fichiers de l'ordinateur pour choisir une photo
export default function ChoixPhoto({ titre, nom, photo, onChoisir }) {
  const [erreur, setErreur] = useState();

  async function choisir({ target }) {
    const fichier = target.files[0];
    target.value = ""; // permet de rechoisir le même fichier
    if (!fichier) return;
    try {
      onChoisir(await reduirePhoto(fichier));
      setErreur(undefined);
    } catch (e) {
      setErreur(messageErreur(e.message));
    }
  }

  return (
    <>
      <label className="choix-photo" title="Choisir une photo">
        <input
          className="masque"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label={titre}
          onChange={choisir}
        />
        <Portrait nom={nom} photo={photo} />
        <span className="choix-photo-plus" aria-hidden="true">
          +
        </span>
      </label>
      {erreur && (
        <span className="champ-erreur" role="alert">
          {erreur}
        </span>
      )}
    </>
  );
}
