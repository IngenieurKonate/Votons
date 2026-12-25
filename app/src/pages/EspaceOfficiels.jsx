import { Link } from "react-router-dom";
import Chargement from "../components/Chargement";
import ChoixCompte from "../components/ChoixCompte";
import ComptePret from "../components/ComptePret";
import MessageErreur from "../components/MessageErreur";
import { useSession } from "../services/compte";
import { useElections } from "../services/elections";
import { NOMS_ETAPES } from "../services/etapes";
import { aFaire, roleDuCompte } from "../services/roles";

// L'entrée des officiels : les élections où le compte connecté a un rôle, et ce qu'il doit y faire.
export default function EspaceOfficiels() {
  return (
    <>
      <title>Espace officiels · Votons</title>
      <h1>Espace officiels</h1>
      <div className="section pile">
        <ChoixCompte>
          <span>Comptes d'essai</span>
        </ChoixCompte>
        <ComptePret>
          <MesElections />
        </ComptePret>
      </div>
    </>
  );
}

function MesElections() {
  const { mode, compte } = useSession();
  const { donnees: elections, erreur, reessayer } = useElections();

  if (erreur) return <MessageErreur code={erreur} reessayer={reessayer} />;
  if (!elections) return <Chargement>Chargement de vos élections</Chargement>;

  // En mode essai, on peut prendre tous les rôles : on montre toutes les élections
  const essai = mode === "essai";
  const lignes = elections
    .map((election) => ({ election, role: essai ? null : roleDuCompte(election, compte) }))
    .filter(({ role }) => essai || role)
    .reverse(); // la plus récente en premier

  return (
    <section className="pile" aria-labelledby="titre-mes-elections">
      <div className="titre-ligne">
        <h2 id="titre-mes-elections">{essai ? "Toutes les élections" : "Vos élections"}</h2>
        <Link className="bouton" to="/officiels/creer-une-election">
          Créer une élection
        </Link>
      </div>
      {lignes.length === 0 && (
        <div className="message">
          <strong>{essai ? "Aucune élection pour le moment" : "Ce compte n'a de rôle dans aucune élection"}</strong>
          {essai
            ? "Créez la première."
            : "Vérifiez que vous avez choisi le bon compte dans MetaMask, ou créez une élection."}
        </div>
      )}
      {lignes.length > 0 && (
        <ul className="elections">
          {lignes.map(({ election, role }) => (
            <li key={election.id} className="election">
              <Link to={`/officiels/elections/${election.id}${role ? `/${role.chemin}` : ""}`}>
                {election.nom}
              </Link>
              <span>Étape : {NOMS_ETAPES[election.etape]}</span>
              {role && (
                <span className="election-dates">
                  {role.nom}
                  <br />
                  <Tache>{aFaire(election, role.chemin, compte)}</Tache>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// Ce qui attend l'officiel ressort ; le reste reste discret
const Tache = ({ children }) =>
  children ? <strong className="a-faire">À faire : {children}</strong> : "Rien à faire pour le moment";
