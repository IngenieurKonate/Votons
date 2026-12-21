import { useOutletContext } from "react-router-dom";
import Acces from "../components/Acces";
import InfosElection from "../components/InfosElection";
import { PUBLIC } from "../services/roles";

// Une élection, côté électeurs
export default function PageElection() {
  const election = useOutletContext();

  return (
    <>
      <title>{`${election.nom} · Votons`}</title>
      <InfosElection election={election} />
      <section className="section">
        <h2>Que voulez-vous faire ?</h2>
        <Acces pages={PUBLIC} className="acces--public" />
      </section>
    </>
  );
}
