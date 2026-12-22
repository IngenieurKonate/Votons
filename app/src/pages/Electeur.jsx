import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import Bouton from "../components/Bouton";
import Champ from "../components/Champ";
import ChoixFichier from "../components/ChoixFichier";
import Copier from "../components/Copier";
import CarteElecteur from "../components/CarteElecteur";
import CodeInscription from "../components/CodeInscription";
import MessageErreur from "../components/MessageErreur";
import Vote from "../components/Vote";
import { creerSecret, empreinteSecret } from "../services/calculs";
import { AWA } from "../services/donneesFictives";
import { AIDES_ESSAI } from "../services/elections";
import { messageErreur } from "../services/erreurs";
import { ETAPE } from "../services/etapes";
import { contenuFichier, enregistrer, lireFichier, nomFichier, SECRET } from "../services/fichiers";
import { estInscrit } from "../services/inscription";

const mouvementReduit = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const attendre = (duree) => new Promise((fin) => setTimeout(fin, mouvementReduit() ? 0 : duree));

export default function Electeur() {
  const election = useOutletContext();
  const { etape } = election;

  return (
    <>
      <title>{`Électeur · ${election.nom}`}</title>
      <div className="pile">
        <h2>Je suis électeur</h2>
        {etape === ETAPE.CREATION && (
          <div className="message">
            <strong>Les inscriptions ne sont pas encore ouvertes</strong>
            Revenez quand l'élection sera à l'étape Inscriptions.
          </div>
        )}
        {etape === ETAPE.INSCRIPTIONS && <CreationSecret />}
        {etape === ETAPE.VALIDATION && (
          <div className="message">
            <strong>Les inscriptions sont fermées</strong>
            Le vote s'ouvrira quand la liste sera validée.
          </div>
        )}
        {(etape === ETAPE.INSCRIPTIONS || etape === ETAPE.VALIDATION) && <Verification />}
        {/* Reste affiché après la fermeture, pour ne pas perdre un reçu */}
        {etape >= ETAPE.VOTE && <Vote />}
      </div>
    </>
  );
}

function CreationSecret() {
  const election = useOutletContext();
  const [secret, setSecret] = useState(null);
  const [enCours, setEnCours] = useState(false);
  const [scellee, setScellee] = useState(false);
  const [erreur, setErreur] = useState(null);

  // Le secret n'est gardé qu'une fois enregistré : sans son fichier, l'électeur ne pourrait pas voter
  async function creer() {
    setErreur(null);
    setEnCours(true);
    const nouveau = creerSecret();
    // La carte met 0,8 s à se retourner : on la laisse finir, même si le fichier part tout de suite
    // (navigateur sans fenêtre « Enregistrer sous »)
    const retournement = attendre(800);
    try {
      const garde = await enregistrer(nomFichier(SECRET, election), contenuFichier(SECRET, election, nouveau));
      await retournement;
      if (garde) {
        // Le sceau se pose après l'enregistrement : avant, la fenêtre le cacherait
        setScellee(true);
        await attendre(1300);
        setSecret(nouveau);
      }
    } catch {
      setErreur("EnregistrementImpossible");
    }
    setEnCours(false);
  }

  if (secret === null)
    return (
      <div className="carte secret-creer">
        <CarteElecteur retournee={enCours} scellee={scellee} />
        <Bouton disabled={enCours} onClick={creer}>
          {scellee ? "✓ Carte enregistrée" : enCours ? "Enregistrez votre carte…" : "Créer mon secret"}
        </Bouton>
        <p className="secondaire">Gardez ce fichier. Sans lui, vous ne pouvez pas voter.</p>
        {erreur && <MessageErreur code={erreur} />}
      </div>
    );

  return (
    <div className="carte pile">
      <div className="secret-pret">
        <CarteElecteur retournee scellee />
        <p className="secret-garde" role="status">
          <span aria-hidden="true">✓</span>
          Votre carte d'électeur secrète est créée et enregistrée sur votre appareil.
        </p>
      </div>
      <CodeInscription code={String(empreinteSecret(secret))} election={election} />
    </div>
  );
}

// Avant le vote, l'électeur peut vérifier que l'agent l'a bien mis dans la liste
function Verification() {
  const election = useOutletContext();
  const [secret, setSecret] = useState(null);
  const [cnie, setCnie] = useState("");
  const [erreurFichier, setErreurFichier] = useState();
  const [reponse, setReponse] = useState(null); // { inscrit } ou { erreur }
  const [ouvert, setOuvert] = useState(false);

  function charger(texte) {
    setReponse(null);
    try {
      setSecret(lireFichier(SECRET, election, texte));
      setErreurFichier(undefined);
    } catch (e) {
      setSecret(null);
      setErreurFichier(messageErreur(e.message));
    }
  }

  function verifier(evenement) {
    evenement.preventDefault();
    try {
      setReponse({ inscrit: estInscrit(election, cnie, secret) });
    } catch (e) {
      setReponse({ erreur: messageErreur(e.message) });
    }
  }

  let raison;
  if (secret === null) raison = "Chargez votre fichier secret";
  else if (!cnie.trim()) raison = "Écrivez votre numéro de CNIE";

  // Fermé au départ : un petit bouton l'ouvre, pour laisser la place à l'essentiel
  const bascule = (
    <button
      type="button"
      className="deroulant"
      aria-expanded={ouvert}
      onClick={() => setOuvert(!ouvert)}
    >
      Vérifier mon inscription
      <span aria-hidden="true">{ouvert ? "▴" : "▾"}</span>
    </button>
  );
  if (!ouvert) return <div>{bascule}</div>;

  return (
    <form className="carte pile verification-ouverte" onSubmit={verifier}>
      {bascule}
      <ChoixFichier
        nom="Mon fichier secret"
        lire={charger}
        charge={secret !== null}
        erreur={erreurFichier}
      />
      <Champ
        nom="Mon numéro de CNIE"
        value={cnie}
        erreur={reponse?.erreur}
        onChange={({ target }) => {
          setCnie(target.value);
          setReponse(null);
        }}
      />
      <div className="actions actions--debut">
        <Bouton type="submit" raison={raison}>
          Vérifier mon inscription
        </Bouton>
        {AIDES_ESSAI && (
          <Bouton
            leger
            onClick={() => {
              setSecret(AWA.secret);
              setCnie(AWA.cnie);
              setErreurFichier(undefined);
              setReponse(null);
            }}
          >
            Remplir avec Awa
          </Bouton>
        )}
      </div>
      {reponse && !reponse.erreur && (
        <div className={`message ${reponse.inscrit ? "message--succes" : ""}`} role="status">
          <strong>
            {reponse.inscrit
              ? "Vous êtes inscrit."
              : "Pas encore inscrit : vérifiez votre numéro et votre fichier, ou revoyez l'agent."}
          </strong>
        </div>
      )}
    </form>
  );
}
