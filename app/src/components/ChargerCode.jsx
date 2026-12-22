import { useEffect, useRef, useState } from "react";
import { messageErreur } from "../services/erreurs";
import { lireCodeRecu } from "../services/inscription";
import { lireQrImage, lireQrVideo } from "../services/qr";
import { abregerAdresse } from "../services/textes";

// Le code d'inscription de l'électeur, sans rien taper : l'agent scanne le code QR, ou charge
// le fichier (texte ou image du code QR). `onCode` reçoit le code vérifié, ou "" pour l'effacer.
export default function ChargerCode({ code, onCode, disabled }) {
  const [camera, setCamera] = useState(false);
  const [erreur, setErreur] = useState();

  function recevoir(texte) {
    onCode(lireCodeRecu(texte));
    setErreur(undefined);
    setCamera(false);
  }

  async function choisir({ target }) {
    const fichier = target.files[0];
    target.value = ""; // permet de rechoisir le même fichier
    if (!fichier) return;
    setCamera(false);
    try {
      recevoir(fichier.type.startsWith("image/") ? await lireQrImage(fichier) : await fichier.text());
    } catch (e) {
      setErreur(messageErreur(e.message));
    }
  }

  return (
    <div className="champ" role="group" aria-label="Code d'inscription">
      <strong>Code d'inscription</strong>
      {code ? (
        <div className="code-lu" role="status">
          <span className="reussi">✓ Code lu</span>
          <span className="repere" title={code}>
            {abregerAdresse(code)}
          </span>
          <button type="button" className="lien" disabled={disabled} onClick={() => onCode("")}>
            Changer
          </button>
        </div>
      ) : (
        <div className="code-choix">
          <button
            type="button"
            disabled={disabled}
            aria-expanded={camera}
            onClick={() => {
              setErreur(undefined);
              setCamera(!camera);
            }}
          >
            <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
              <path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3" />
              <path d="M7.5 7.5h3v3h-3zM13.5 7.5h3v3h-3zM7.5 13.5h3v3h-3zM13.5 13.5v3h3" />
            </svg>
            <strong>{camera ? "Fermer la caméra" : "Scanner le code QR"}</strong>
            <span>Avec la caméra</span>
          </button>
          <label className={disabled ? "code-choix--inactif" : undefined}>
            <input
              className="masque"
              type="file"
              accept=".txt,text/plain,image/*"
              disabled={disabled}
              onChange={choisir}
            />
            <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
              <path d="M13 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9zM13 3v6h6" />
              <path d="M12 18v-6M9.5 14.5L12 12l2.5 2.5" />
            </svg>
            <strong>Charger le fichier</strong>
            <span>Texte ou image du code QR</span>
          </label>
        </div>
      )}
      {camera && !disabled && !code && (
        <Camera
          onTexte={recevoir}
          onErreur={(raison) => {
            setErreur(messageErreur(raison));
            setCamera(false);
          }}
        />
      )}
      {erreur && !code && (
        <span className="champ-erreur" role="alert">
          {erreur}
        </span>
      )}
    </div>
  );
}

// La caméra cherche un code QR plusieurs fois par seconde, et s'éteint dès que le code est lu
function Camera({ onTexte, onErreur }) {
  const video = useRef(null);
  const [message, setMessage] = useState("Placez le code QR devant la caméra");
  const actions = useRef();
  actions.current = { onTexte, onErreur };

  useEffect(() => {
    let actif = true;
    let flux;
    let minuterie;

    function chercher() {
      if (!actif) return;
      const texte = lireQrVideo(video.current);
      if (texte) {
        try {
          actions.current.onTexte(texte);
          return;
        } catch (e) {
          setMessage(messageErreur(e.message)); // un autre code QR : on continue à chercher
        }
      }
      minuterie = setTimeout(chercher, 200);
    }

    async function ouvrir() {
      try {
        // facingMode : la caméra arrière sur un téléphone
        flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (!actif) return eteindre();
        video.current.srcObject = flux;
        await video.current.play();
        chercher();
      } catch (e) {
        if (actif) actions.current.onErreur(e.name === "NotAllowedError" ? "CameraRefusee" : "CameraIndisponible");
      }
    }
    const eteindre = () => flux?.getTracks().forEach((piste) => piste.stop());

    ouvrir();
    return () => {
      actif = false;
      clearTimeout(minuterie);
      eteindre();
    };
  }, []);

  return (
    <div className="camera">
      <div className="camera-image">
        <video ref={video} muted playsInline aria-label="Image de la caméra" />
        <span className="camera-cadre" aria-hidden="true" />
      </div>
      <p className="secondaire" role="status">
        {message}
      </p>
    </div>
  );
}
