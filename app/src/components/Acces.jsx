import { Link } from "react-router-dom";

// Grandes cartes qui mènent aux pages d'une élection
export default function Acces({ pages, className = "" }) {
  return (
    <ul className={`acces ${className}`}>
      {pages.map(({ chemin, nom, description }) => (
        <li key={chemin}>
          <Link className="carte" to={chemin}>
            <strong>{nom}</strong>
            <span className="secondaire">{description}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
