import { useOutletContext } from "react-router-dom";
import Acces from "../components/Acces";
import InfosElection from "../components/InfosElection";
import { OFFICIELS } from "../services/roles";

// Une élection, côté officiels : choisir son rôle
export default function ElectionOfficiels() {
  const election = useOutletContext();

  return (
    <>
      <title>{`Officiels · ${election.nom}`}</title>
      <InfosElection election={election} />
      <section className="section">
        <h2>Quel est votre rôle ?</h2>
        <p className="secondaire">Chaque page demande le compte MetaMask de ce rôle.</p>
        <Acces pages={OFFICIELS} className="acces--officiels" />
      </section>
    </>
  );
}
