import { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import Bouton from "../components/Bouton";
import CadreOfficiel from "../components/CadreOfficiel";
import ChoixFichier from "../components/ChoixFichier";
import Coffre from "../components/Coffre";
import MessageErreur from "../components/MessageErreur";
import SuiviTransaction from "../components/SuiviTransaction";
import { clePublique, creerCleScrutateur, memePoint } from "../services/calculs";
import { useCompte } from "../services/compte";
import { cleExemple } from "../services/donneesFictives";
import {
  AIDES_ESSAI,
  deposerPart,
  DONNEES_FICTIVES,
  publierCle,
  publierResultat,
  totauxDechiffres,
} from "../services/elections";
import { messageErreur } from "../services/erreurs";
import { ETAPE } from "../services/etapes";
import { CLE, contenuFichier, enregistrer, lireFichier, nomFichier } from "../services/fichiers";
import { RESEAU_VOULU, SEPOLIA } from "../services/reseaux";
import { compterVoix } from "../services/resultat";
import { compter } from "../services/textes";
import { useAction } from "../services/useAction";

// Clés créées dans cet onglet, pour les essais en local : on évite de recharger le fichier.
// Rien n'est écrit sur l'ordinateur ; recharger la page les oublie.
const clesDeCetOnglet = new Map();
const repere = (election, compte) => `${election.adresse} ${compte}`;

export default function Scrutateur() {
  const { etape } = useOutletContext();

  return (
    <CadreOfficiel chemin="scrutateur">
      {etape === ETAPE.CREATION && <CreationCle />}
      {etape > ETAPE.CREATION && etape < ETAPE.DEPOUILLEMENT && (
        <Scene phrase="Le coffre reste fermé jusqu'à la fin du vote" />
      )}
      {etape >= ETAPE.DEPOUILLEMENT && <Depouillement />}
    </CadreOfficiel>
  );
}

// Le coffre, une phrase courte, puis l'action possible
function Scene({ clef, phrase, suivi, children }) {
  const election = useOutletContext();
  const compte = useCompte();
  return (
    <>
      <section className="carte coffre-carte">
        <Coffre election={election} compte={compte} clef={clef} />
        <p className="coffre-phrase" role="status" key={phrase}>
          {phrase}
        </p>
        {children}
      </section>
      {/* Le coffre montre déjà la clé qui tourne et la réussite : il reste l'attente sans clé,
          l'erreur, et le lien Etherscan */}
      {((suivi?.etat === "enCours" && clef !== true) ||
        suivi?.etat === "erreur" || (suivi?.etat === "confirme" && RESEAU_VOULU === SEPOLIA)) && (
        <SuiviTransaction {...suivi} />
      )}
    </>
  );
}

function CreationCle() {
  const election = useOutletContext();
  const compte = useCompte();
  const [cle, setCle] = useState(null);
  const [sauvegarde, setSauvegarde] = useState(); // "enCours" ou "erreur"
  const { suivi, enCours, lancer } = useAction();
  const publiee = Boolean(election.cles[compte]);
  const attendues = election.scrutateurs.length - election.nombreCles;

  // Renvoie true seulement si le fichier est bien enregistré
  async function sauvegarder(sk) {
    setSauvegarde("enCours");
    try {
      const garde = await enregistrer(nomFichier(CLE, election), contenuFichier(CLE, election, sk));
      setSauvegarde(undefined);
      return garde;
    } catch {
      setSauvegarde("erreur");
      return false;
    }
  }

  async function creer() {
    // Si la publication échoue, on garde la même clé : le fichier déjà enregistré reste bon
    const nouvelle = cle ?? creerCleScrutateur();
    if (!cle) {
      // Rien n'est publié sans fichier : une clé publiée puis perdue bloquerait le résultat
      if (!(await sauvegarder(nouvelle.sk))) return;
      setCle(nouvelle);
      clesDeCetOnglet.set(repere(election, compte), nouvelle.sk);
    }
    // Avec les vrais contrats, le site crée d'abord la preuve que vous connaissez votre clé
    lancer(() => publierCle(election.id, nouvelle));
  }

  let phrase = "Créez votre clé pour fermer votre serrure";
  if (sauvegarde === "enCours") phrase = "Choisissez où garder votre clé";
  else if (enCours) phrase = "Votre serrure se ferme…";
  else if (publiee)
    phrase = attendues > 0 ? `Serrure fermée. Encore ${compter(attendues, "clé")} attendue${attendues > 1 ? "s" : ""}` : "Le coffre est fermé";

  return (
    <Scene clef={enCours} phrase={phrase} suivi={suivi}>
      {!publiee && !enCours && <Bouton disabled={sauvegarde === "enCours"} onClick={creer}>{cle ? "Publier ma clé" : "Créer ma clé"}</Bouton>}
      {(!publiee || cle) && (
        <p className="secondaire">
          <strong>Gardez bien le fichier de votre clé</strong> : sans lui, le résultat ne pourra jamais être publié.
        </p>
      )}
      {cle && !enCours && (
        <button type="button" className="lien" onClick={() => sauvegarder(cle.sk)}>
          Enregistrer ma clé à nouveau
        </button>
      )}
      {sauvegarde === "erreur" && <MessageErreur code="EnregistrementImpossible" />}
    </Scene>
  );
}

function Depouillement() {
  const election = useOutletContext();
  const compte = useCompte();
  const [cle, setCle] = useState(null);
  const [erreur, setErreur] = useState();
  const part = useAction();
  const publication = useAction();

  const envoyee = Boolean(election.parts[compte]);
  const manquantes = election.scrutateurs.length - Object.keys(election.parts).length;
  const maCle = election.cles[compte];
  const estMaCle = (sk) => Boolean(maCle) && memePoint(clePublique(sk), maCle);
  const publie = election.etape === ETAPE.RESULTAT;

  function utiliser(sk) {
    setCle(sk);
    setErreur(undefined);
  }

  function charger(texte) {
    try {
      const sk = lireFichier(CLE, election, texte);
      if (!estMaCle(sk)) throw new Error("MauvaiseCle");
      utiliser(sk);
    } catch (e) {
      setCle(null);
      setErreur(messageErreur(e.message));
    }
  }

  let phrase = cle === null ? "Chargez votre clé pour ouvrir votre serrure" : "Votre clé est prête";
  if (part.enCours) phrase = "Votre clé tourne dans la serrure…";
  else if (publie) phrase = "Le résultat est publié";
  else if (manquantes === 0) phrase = "Le coffre est ouvert";
  else if (envoyee) phrase = `Serrure ouverte. Encore ${compter(manquantes, "scrutateur")} à attendre`;

  const cleOnglet = AIDES_ESSAI ? clesDeCetOnglet.get(repere(election, compte)) : undefined;
  const cleDExemple = DONNEES_FICTIVES && estMaCle(cleExemple(compte)) ? cleExemple(compte) : undefined;
  const cleEssai = cleOnglet ?? cleDExemple;

  return (
    <Scene
      clef={part.enCours || (cle !== null && !envoyee ? "prete" : false)}
      phrase={phrase}
      suivi={publication.suivi.etat ? publication.suivi : part.suivi}
    >
      {!envoyee && !part.enCours && (
        <>
          {cle === null ? (
            <ChoixFichier principal nom="Charger ma clé" lire={charger} erreur={erreur} />
          ) : (
            <Bouton onClick={() => part.lancer(() => deposerPart(election, { sk: cle, pk: maCle }))}>
              Ouvrir ma serrure
            </Bouton>
          )}
          {cle === null && cleEssai !== undefined && (
            <button type="button" className="lien" onClick={() => utiliser(cleEssai)}>
              Utiliser la clé d'essai
            </button>
          )}
        </>
      )}
      {manquantes === 0 && !publie && (
        <Bouton
          disabled={publication.enCours}
          onClick={() =>
            publication.lancer(async () =>
              publierResultat(election.id, compterVoix(election, await totauxDechiffres(election.id))),
            )
          }
        >
          {publication.enCours ? "Publication…" : "Publier le résultat"}
        </Bouton>
      )}
      {publie && <Link to={`/elections/${election.id}/resultat`}>Voir le résultat</Link>}
    </Scene>
  );
}
