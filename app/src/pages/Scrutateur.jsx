import { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import Bouton from "../components/Bouton";
import CadreOfficiel from "../components/CadreOfficiel";
import ChoixFichier from "../components/ChoixFichier";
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
import { CLE, contenuFichier, lireFichier, nomFichier, telecharger } from "../services/fichiers";
import { compterVoix } from "../services/resultat";
import { useAction } from "../services/useAction";

// Clés créées dans cet onglet, pour les essais en local : on évite de recharger le fichier.
// Rien n'est écrit sur l'ordinateur ; recharger la page les oublie.
const clesDeCetOnglet = new Map();
const repere = (election, compte) => `${election.adresse} ${compte}`;

export default function Scrutateur() {
  const election = useOutletContext();
  const enDepouillement = election.etape >= ETAPE.DEPOUILLEMENT;

  return (
    <CadreOfficiel chemin="scrutateur">
      {enDepouillement ? <Depouillement /> : <CreationCle />}
      <Avancement
        titre={enDepouillement ? "Parts envoyées" : "Clés publiées"}
        election={election}
        faits={Object.keys(enDepouillement ? election.parts : election.cles)}
      />
    </CadreOfficiel>
  );
}

function Avancement({ titre, election, faits }) {
  return (
    <div className="carte pile">
      <p>
        {titre} :{" "}
        <strong>
          {faits.length} / {election.scrutateurs.length}
        </strong>
      </p>
      <ul className="liste-simple">
        {election.scrutateurs.map((adresse, i) => (
          <li key={adresse}>
            Scrutateur {i + 1}{" "}
            {faits.includes(adresse) ? (
              <span className="reussi">✓ Fait</span>
            ) : (
              <span>En attente</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function CreationCle() {
  const election = useOutletContext();
  const compte = useCompte();
  const [cle, setCle] = useState(null);
  const { suivi, enCours, lancer } = useAction();

  let raison;
  if (election.cles[compte]) raison = "Votre clé est publiée";
  else if (election.etape !== ETAPE.CREATION) raison = "Les clés ne peuvent plus être publiées";

  const sauvegarder = (sk) =>
    telecharger(nomFichier(CLE, election), contenuFichier(CLE, election, sk));

  function creer() {
    // Si la publication échoue, on garde la même clé : le fichier déjà téléchargé reste bon
    const nouvelle = cle ?? creerCleScrutateur();
    if (!cle) {
      setCle(nouvelle);
      sauvegarder(nouvelle.sk);
      clesDeCetOnglet.set(repere(election, compte), nouvelle.sk);
    }
    // Avec les vrais contrats, le site crée d'abord la preuve que vous connaissez votre clé
    lancer(() => publierCle(election.id, nouvelle));
  }

  return (
    <>
      <div className="carte pile">
        <h3>Ma clé</h3>
        <p>
          Votre clé servira à ouvrir le total après le vote. Le site télécharge votre fichier de
          clé, puis publie seulement sa partie publique.
        </p>
        <div className="message message--attention">
          <strong>Gardez bien ce fichier</strong>
          S'il est perdu, le résultat de l'élection ne pourra jamais être publié. Ne le donnez à
          personne.
        </div>
        <div className="actions actions--debut">
          <Bouton raison={raison} disabled={enCours} onClick={creer}>
            Créer ma clé
          </Bouton>
          {cle && (
            <Bouton leger onClick={() => sauvegarder(cle.sk)}>
              Télécharger à nouveau
            </Bouton>
          )}
        </div>
      </div>
      <SuiviTransaction {...suivi} />
    </>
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

  function charger(texte) {
    try {
      const sk = lireFichier(CLE, election, texte);
      if (!estMaCle(sk)) throw new Error("MauvaiseCle");
      setCle(sk);
      setErreur(undefined);
    } catch (e) {
      setCle(null);
      setErreur(messageErreur(e.message));
    }
  }

  let raison;
  if (envoyee) raison = "Votre part est envoyée";
  else if (cle === null) raison = "Chargez d'abord votre clé";

  let raisonPublication;
  if (manquantes === 1) raisonPublication = "Il manque la part d'un scrutateur";
  if (manquantes > 1) raisonPublication = `Il manque les parts de ${manquantes} scrutateurs`;

  return (
    <>
      {election.etape === ETAPE.DEPOUILLEMENT && (
        <div className="carte pile">
          <h3>Ma part</h3>
          {!envoyee && (
            <ChoixFichier
              nom="Mon fichier de clé"
              lire={charger}
              charge={cle !== null}
              erreur={erreur}
              disabled={part.enCours}
            />
          )}
          <div className="actions actions--debut">
            <Bouton
              raison={raison}
              disabled={part.enCours}
              onClick={() =>
                part.lancer(() => deposerPart(election, { sk: cle, pk: maCle }))
              }
            >
              Envoyer ma part
            </Bouton>
            {AIDES_ESSAI && !envoyee && cle === null && clesDeCetOnglet.has(repere(election, compte)) && (
              <Bouton
                leger
                disabled={part.enCours}
                onClick={() => {
                  setCle(clesDeCetOnglet.get(repere(election, compte)));
                  setErreur(undefined);
                }}
              >
                Utiliser la clé créée dans cet onglet
              </Bouton>
            )}
            {DONNEES_FICTIVES && !envoyee && estMaCle(cleExemple(compte)) && (
              <Bouton
                leger
                disabled={part.enCours}
                onClick={() => {
                  setCle(cleExemple(compte));
                  setErreur(undefined);
                }}
              >
                Utiliser la clé d'exemple
              </Bouton>
            )}
          </div>
          <SuiviTransaction {...part.suivi} />
        </div>
      )}

      <div className="carte pile">
        <h3>Le résultat</h3>
        {election.etape === ETAPE.RESULTAT ? (
          <p>
            Le résultat est publié. <Link to="../resultat">Voir le résultat</Link>
          </p>
        ) : (
          <Bouton
            raison={raisonPublication}
            disabled={publication.enCours}
            onClick={() =>
              publication.lancer(async () =>
                publierResultat(
                  election.id,
                  compterVoix(election, await totauxDechiffres(election.id)),
                ),
              )
            }
          >
            Publier le résultat
          </Bouton>
        )}
        <SuiviTransaction {...publication.suivi} />
      </div>
    </>
  );
}
