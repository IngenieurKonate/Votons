import { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import Bouton from "../components/Bouton";
import Champ from "../components/Champ";
import ChoixFichier from "../components/ChoixFichier";
import Copier from "../components/Copier";
import Vote from "../components/Vote";
import { creerSecret, empreinteSecret } from "../services/calculs";
import { AWA } from "../services/donneesFictives";
import { AIDES_ESSAI } from "../services/elections";
import { messageErreur } from "../services/erreurs";
import { ETAPE } from "../services/etapes";
import { contenuFichier, lireFichier, nomFichier, SECRET, telecharger } from "../services/fichiers";
import { estInscrit } from "../services/inscription";

export default function Electeur() {
  const election = useOutletContext();
  const { etape } = election;

  return (
    <>
      <title>{`Électeur · ${election.nom}`}</title>
      <Link className="retour" to="..">
        Retour
      </Link>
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

  const sauvegarder = (valeur) =>
    telecharger(nomFichier(SECRET, election), contenuFichier(SECRET, election, valeur));

  function creer() {
    const nouveau = creerSecret();
    setSecret(nouveau);
    sauvegarder(nouveau);
  }

  const code = secret === null ? "" : String(empreinteSecret(secret));

  return (
    <div className="carte pile">
      <h3>1. Créer mon secret</h3>
      <p>
        Le site crée un secret dans votre navigateur et le télécharge dans un fichier. Vous en
        aurez besoin pour voter.
      </p>
      <div className="message message--attention">
        <strong>Gardez bien ce fichier</strong>
        Si vous le perdez, vous ne pourrez pas voter. Ne le donnez à personne, pas même à l'agent.
      </div>
      {secret === null ? (
        <div>
          <Bouton onClick={creer}>Créer mon secret</Bouton>
        </div>
      ) : (
        <>
          <div className="champ">
            <strong>Mon code d'inscription</strong>
            <span className="secondaire">
              Donnez ce code à l'agent, avec votre carte d'identité. Il ne révèle pas votre secret.
            </span>
            <output className="code repere">{code}</output>
          </div>
          <div className="actions actions--debut">
            <Copier texte={code}>Copier le code</Copier>
            <Bouton leger onClick={() => sauvegarder(secret)}>
              Télécharger à nouveau
            </Bouton>
          </div>
        </>
      )}
    </div>
  );
}

function Verification() {
  const election = useOutletContext();
  const [secret, setSecret] = useState(null);
  const [cnie, setCnie] = useState("");
  const [erreurFichier, setErreurFichier] = useState();
  const [reponse, setReponse] = useState(null); // { inscrit } ou { erreur }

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

  return (
    <form className="carte pile" onSubmit={verifier}>
      <h3>{election.etape === ETAPE.INSCRIPTIONS && "2. "}Vérifier mon inscription</h3>
      <p>Après votre passage chez l'agent, vérifiez que vous êtes bien dans la liste.</p>
      <ChoixFichier
        nom="Mon fichier secret"
        lire={charger}
        charge={secret !== null}
        erreur={erreurFichier}
      />
      <Champ
        nom="Mon numéro de CNIE"
        aide="Il reste dans votre navigateur."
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
          <strong>{reponse.inscrit ? "Vous êtes inscrit" : "Vous n'êtes pas encore inscrit"}</strong>
          {reponse.inscrit
            ? "Votre empreinte est dans la liste. Gardez votre fichier pour le jour du vote."
            : "Vérifiez votre numéro et votre fichier. S'ils sont justes, retournez voir l'agent."}
        </div>
      )}
    </form>
  );
}
