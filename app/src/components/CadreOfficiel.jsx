import { useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { connecterMetaMask, useSession, utiliserCompte } from "../services/compte";
import { peutSignerEnEssai } from "../services/elections";
import { comptesDuRole, OFFICIELS } from "../services/roles";
import Bouton from "./Bouton";
import ChoixCompte, { useDemande } from "./ChoixCompte";
import MessageErreur from "./MessageErreur";
import ComptePret from "./ComptePret";

const SANS_ROLE = "0x000000000000000000000000000000000000dEaD";

// Entoure la page d'un officiel : choix du compte et contrôle de son rôle.
// Sans le bon rôle, aucune action ne s'affiche. La vraie protection est dans le contrat.
export default function CadreOfficiel({ chemin, children }) {
  const election = useOutletContext();
  const { mode, compte } = useSession();
  const { nom } = OFFICIELS.find((role) => role.chemin === chemin);
  const autorises = comptesDuRole(election, chemin);
  const comptes = listerComptes(election);
  const essai = mode === "essai";
  // En mode essai, seuls les comptes de test de Hardhat peuvent signer
  const signables = autorises.filter(peutSignerEnEssai);
  const bonCompte = autorises.includes(compte) && (!essai || peutSignerEnEssai(compte));

  // En mode essai, on arrive sur la page avec un compte qui a le bon rôle et qui peut signer
  useEffect(() => {
    if (essai && !signables.includes(compte) && signables[0]) utiliserCompte(signables[0]);
  }, [election.id, chemin, mode]);

  return (
    <>
      <title>{`${nom} · ${election.nom}`}</title>
      <div className="pile">
        <h2>{nom}</h2>
        <ChoixCompte>
          <label className="compte-essai">
            <span>Compte d'essai</span>
            <select
              value={comptes.some(([, adresse]) => adresse === compte) ? compte : SANS_ROLE}
              onChange={({ target }) => utiliserCompte(target.value)}
            >
              {comptes.map(([titre, adresse]) => (
                <option key={adresse} value={adresse}>
                  {titre}
                </option>
              ))}
              <option value={SANS_ROLE}>Sans rôle</option>
            </select>
          </label>
        </ChoixCompte>
        <ComptePret>
          {essai && signables.length === 0 ? (
            <RoleMetaMask nom={nom} />
          ) : bonCompte ? (
            // Changer de compte vide les champs et les messages du précédent
            <div key={compte} className="pile">
              {children}
            </div>
          ) : (
            <div className="message">
              <strong>Ce compte n'a pas le bon rôle</strong>
              Cette page est réservée au rôle « {nom} » de cette élection.
            </div>
          )}
        </ComptePret>
      </div>
    </>
  );
}

// Les comptes d'essai proposés : seulement ceux qui peuvent signer
const listerComptes = (election) =>
  OFFICIELS.flatMap(({ chemin, nom }) => {
    const adresses = comptesDuRole(election, chemin);
    return adresses
      .map((adresse, i) => [adresses.length > 1 ? `${nom} ${i + 1}` : nom, adresse])
      .filter(([, adresse]) => peutSignerEnEssai(adresse));
  });

// Le rôle appartient à un compte MetaMask : un compte d'essai ne pourrait pas signer à sa place
function RoleMetaMask({ nom }) {
  const { erreur, enCours, essayer } = useDemande();
  return (
    <div className="message pile">
      <div>
        <strong>Ce rôle est tenu par un compte MetaMask</strong>
        Connectez le compte « {nom} » dans MetaMask.
      </div>
      <div>
        <Bouton disabled={enCours} onClick={() => essayer(connecterMetaMask)}>
          Connecter MetaMask
        </Bouton>
      </div>
      {erreur && <MessageErreur code={erreur} />}
    </div>
  );
}
