import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { telecharger } from "../services/fichiers";
import Bouton from "./Bouton";
import Copier from "./Copier";

const mouvementReduit = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// Le code d'inscription, à donner à l'agent : il se calcule chiffre par chiffre, puis se copie,
// se télécharge en texte ou en code QR. Ce n'est pas le secret : il ne permet pas de voter.
export default function CodeInscription({ code, election }) {
  const texte = useCalcul(code);
  const [qr, setQr] = useState(null);

  useEffect(() => {
    let actif = true;
    QRCode.toDataURL(code, { margin: 1, width: 400, color: { dark: "#16112a", light: "#ffffff" } }).then(
      (image) => actif && setQr(image),
    );
    return () => {
      actif = false;
    };
  }, [code]);

  const nom = `votons-code-inscription-${election.id}`;

  return (
    <section className="code-agent" aria-labelledby="titre-code">
      <h3 id="titre-code">Donnez ce code à l'agent pour finaliser votre inscription</h3>
      <div className="code-agent-corps">
        <output className="code-agent-code repere" aria-label="Code d'inscription" aria-live="off">
          {texte}
        </output>
        {qr && <img className="code-agent-qr" src={qr} alt="Code QR du code d'inscription" width="160" height="160" />}
      </div>
      <div className="actions actions--debut">
        <Copier texte={code}>Copier le code</Copier>
        <Bouton leger onClick={() => telecharger(`${nom}.txt`, `${code}\n`, "text/plain")}>
          Télécharger le code
        </Bouton>
        <Bouton
          leger
          disabled={!qr}
          onClick={async () => telecharger(`${nom}.png`, await (await fetch(qr)).blob())}
        >
          Télécharger le code QR
        </Bouton>
      </div>
    </section>
  );
}

// Le code apparaît chiffre par chiffre, comme s'il se calculait
function useCalcul(code) {
  const [texte, setTexte] = useState(() => (mouvementReduit() ? code : ""));
  useEffect(() => {
    if (mouvementReduit()) {
      setTexte(code);
      return undefined;
    }
    const debut = performance.now() + 300;
    let image;
    const avancer = (maintenant) => {
      const t = Math.min(1, Math.max(0, (maintenant - debut) / 1200));
      const fixes = Math.floor(t * code.length);
      setTexte(code.slice(0, fixes) + [...code.slice(fixes)].map(() => Math.floor(Math.random() * 10)).join(""));
      if (t < 1) image = requestAnimationFrame(avancer);
    };
    image = requestAnimationFrame(avancer);
    return () => cancelAnimationFrame(image);
  }, [code]);
  return texte;
}
