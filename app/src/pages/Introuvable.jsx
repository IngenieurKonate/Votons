import { Link } from "react-router-dom";

export default function Introuvable() {
  return (
    <div className="pile">
      <title>Page introuvable · Votons</title>
      <h1>Cette page n'existe pas</h1>
      <p>
        <Link to="/">Voir toutes les élections</Link>
      </p>
    </div>
  );
}
