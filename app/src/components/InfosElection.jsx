import { dateComplete } from "../services/dates";

export default function InfosElection({ election }) {
  return (
    <dl className="infos carte">
      <div>
        <dt>Début du vote</dt>
        <dd>{dateComplete(election.debutVote)}</dd>
      </div>
      <div>
        <dt>Fin du vote</dt>
        <dd>{dateComplete(election.finVote)}</dd>
      </div>
      <div>
        <dt>Inscrits</dt>
        <dd>{election.nombreInscrits}</dd>
      </div>
      <div>
        <dt>Votes reçus</dt>
        <dd>{election.nombreVotes}</dd>
      </div>
    </dl>
  );
}
