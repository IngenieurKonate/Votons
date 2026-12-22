import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Bouton from "../components/Bouton";
import Champ from "../components/Champ";
import ChoixCompte from "../components/ChoixCompte";
import ChoixFichier from "../components/ChoixFichier";
import ChoixPhoto from "../components/ChoixPhoto";
import ComptePret from "../components/ComptePret";
import SuiviTransaction from "../components/SuiviTransaction";
import { useSession, utiliserCompte } from "../services/compte";
import { AIDES_ESSAI, COMPTE_FICTIF, COMPTES_DEMO, COMPTES_EXEMPLE, creerElection } from "../services/elections";
import { messageErreur } from "../services/erreurs";
import { exempleTetouan } from "../services/exempleTetouan";
import {
  lireOfficiels,
  MAX_CANDIDATS,
  MIN_CANDIDATS,
  SAISIE_VIDE,
  verifierSaisie,
  versParametres,
} from "../services/formulaireElection";
import { garderPhotos } from "../services/photos";
import { useAction } from "../services/useAction";

export default function CreerElection() {
  const [saisie, setSaisie] = useState(SAISIE_VIDE);
  const [photos, setPhotos] = useState([]); // photos[i] : celle choisie pour le candidat i
  const [erreurs, setErreurs] = useState({});
  const [fichier, setFichier] = useState({}); // celui des officiels : { charge } ou { erreur }
  const { suivi, enCours, lancer } = useAction();
  const formulaire = useRef(null);
  const naviguer = useNavigate();
  const { mode, compte } = useSession();

  // En mode essai, c'est toujours le même compte qui crée les élections
  useEffect(() => {
    if (mode === "essai") utiliserCompte(COMPTE_FICTIF);
  }, [mode]);

  // Nouvelle saisie : les anciennes erreurs ne sont plus à jour, on les efface
  function remplacer(suivante) {
    setSaisie(suivante);
    setErreurs({});
    setFichier({});
  }

  // Remplit les adresses d'un coup, et montre tout de suite celles qui ne vont pas
  function remplirOfficiels(texte) {
    try {
      const suivante = { ...saisie, ...lireOfficiels(texte) };
      remplacer(suivante);
      const trouvees = Object.entries(verifierSaisie(suivante, compte, Date.now() / 1000));
      setErreurs(Object.fromEntries(trouvees.filter(([champ]) => /^(agent|responsables|scrutateurs)/.test(champ))));
      setFichier({ charge: true });
    } catch (e) {
      setFichier({ erreur: messageErreur(e.message) });
    }
  }

  // Propriétés d'un champ simple ("nom"), ou d'un champ dans une liste ("candidats", 2)
  function lier(champ, i) {
    const dansListe = i !== undefined;
    return {
      value: dansListe ? saisie[champ][i] : saisie[champ],
      erreur: erreurs[dansListe ? `${champ}.${i}` : champ],
      onChange: ({ target: { value } }) =>
        remplacer({ ...saisie, [champ]: dansListe ? saisie[champ].with(i, value) : value }),
    };
  }

  function choisirPhoto(i, photo) {
    setPhotos((avant) => Object.assign([...avant], { [i]: photo }));
  }

  function retirerCandidat(i) {
    remplacer({ ...saisie, candidats: candidats.toSpliced(i, 1) });
    setPhotos(photos.toSpliced(i, 1));
  }

  async function envoyer(evenement) {
    evenement.preventDefault();
    const trouvees = verifierSaisie(saisie, compte, Date.now() / 1000);
    setErreurs(trouvees);
    if (Object.keys(trouvees).length > 0) {
      // Après l'affichage des erreurs, on place le curseur sur la première
      setTimeout(() => formulaire.current?.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }
    const parametres = versParametres(saisie);
    const reponse = await lancer(() => creerElection(parametres));
    if (!reponse) return;
    garderPhotos(parametres.candidats, photos);
    naviguer(`/officiels/elections/${reponse.id}/administrateur`);
  }

  const { candidats, scrutateurs } = saisie;
  const nombreErreurs = Object.keys(erreurs).length;

  return (
    <>
      <title>Créer une élection · Votons</title>
      <div className="titre-ligne">
        <h1>Créer une élection</h1>
        {AIDES_ESSAI && (
          <Bouton
            leger
            disabled={enCours}
            onClick={() => {
              // Avec MetaMask, les rôles vont aux comptes MetaMask de l'équipe (sans l'admin, qui crée)
              const comptes = mode === "metamask" && COMPTES_DEMO ? COMPTES_DEMO.slice(1) : COMPTES_EXEMPLE;
              remplacer(exempleTetouan(comptes));
              setPhotos([]);
            }}
          >
            Remplir avec l'exemple de Tétouan
          </Bouton>
        )}
      </div>
      <ChoixCompte>
        <span>Compte d'essai : Admin</span>
      </ChoixCompte>

      <ComptePret>
        <form ref={formulaire} className="formulaire" onSubmit={envoyer} noValidate>
          <fieldset disabled={enCours}>
            <legend>L'élection</legend>
            <Champ nom="Nom de l'élection" {...lier("nom")} />
            <div className="deux-colonnes">
              <Champ nom="Début du vote" type="datetime-local" {...lier("debutVote")} />
              <Champ nom="Fin du vote" type="datetime-local" {...lier("finVote")} />
            </div>
          </fieldset>

          <fieldset disabled={enCours}>
            <legend>Les candidats</legend>
            <p className="secondaire">
              De {MIN_CANDIDATS} à {MAX_CANDIDATS} candidats. Le vote blanc est ajouté tout seul.
              Cliquez sur le rond pour choisir une photo. Sans photo, ce sont les initiales.
            </p>
            {candidats.map((nom, i) => (
              <Champ
                key={i}
                nom={`Candidat ${i + 1}`}
                {...lier("candidats", i)}
                avant={
                  <ChoixPhoto
                    titre={`Photo du candidat ${i + 1}`}
                    nom={nom}
                    photo={photos[i]}
                    onChoisir={(photo) => choisirPhoto(i, photo)}
                  />
                }
                action={
                  candidats.length > MIN_CANDIDATS && (
                    <button
                      type="button"
                      className="lien"
                      aria-label={`Retirer le candidat ${i + 1}`}
                      onClick={() => retirerCandidat(i)}
                    >
                      Retirer
                    </button>
                  )
                }
              />
            ))}
            <Bouton
              leger
              raison={candidats.length >= MAX_CANDIDATS ? "9 candidats au maximum" : undefined}
              onClick={() => remplacer({ ...saisie, candidats: [...candidats, ""] })}
            >
              Ajouter un candidat
            </Bouton>
          </fieldset>

          <fieldset className="officiels" disabled={enCours}>
            <legend>Les officiels</legend>
            <ChoixFichier
              petit
              nom="Remplir depuis un fichier"
              accept=".txt,.csv,text/plain,text/csv"
              lire={remplirOfficiels}
              charge={fichier.charge}
            />
            {fichier.erreur && (
              <p className="champ-erreur" role="alert">
                {fichier.erreur}
              </p>
            )}
            <p className="secondaire">
              Collez l'adresse MetaMask de chacun. Elles doivent toutes être différentes, et
              différentes de la vôtre.
            </p>
            <Champ
              nom="Agent"
              aide="Il vérifie les cartes d'identité et inscrit les électeurs."
              adresse
              {...lier("agent")}
            />
            {saisie.responsables.map((_, i) => (
              <Champ
                key={i}
                nom={`Responsable ${i + 1}`}
                aide={i === 0 ? "Deux responsables sur trois valident la liste." : undefined}
                adresse
                {...lier("responsables", i)}
              />
            ))}
            <div className="champ" role="radiogroup" aria-labelledby="nombre-scrutateurs">
              <strong id="nombre-scrutateurs">Nombre de scrutateurs</strong>
              <span className="secondaire">
                Ils ouvrent le total ensemble. Avec trois, personne ne peut l'ouvrir seul.
              </span>
              <div className="choix">
                {[3, 1].map((n) => (
                  <label key={n}>
                    <input
                      type="radio"
                      name="nombre-scrutateurs"
                      checked={scrutateurs.length === n}
                      onChange={() =>
                        remplacer({
                          ...saisie,
                          scrutateurs: Array.from({ length: n }, (_, i) => scrutateurs[i] ?? ""),
                        })
                      }
                    />
                    {n === 1 ? "1, pour un essai" : "3"}
                  </label>
                ))}
              </div>
            </div>
            {scrutateurs.map((_, i) => (
              <Champ key={i} nom={`Scrutateur ${i + 1}`} adresse {...lier("scrutateurs", i)} />
            ))}
          </fieldset>

          {nombreErreurs > 0 && (
            <p className="champ-erreur" role="alert">
              {nombreErreurs === 1
                ? "Il y a 1 champ à corriger."
                : `Il y a ${nombreErreurs} champs à corriger.`}
            </p>
          )}
          <SuiviTransaction {...suivi} />
          <div>
            <Bouton type="submit" disabled={enCours}>
              Créer l'élection
            </Bouton>
          </div>
        </form>
      </ComptePret>
    </>
  );
}
