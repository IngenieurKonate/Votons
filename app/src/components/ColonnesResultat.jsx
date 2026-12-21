import { preparerResultat } from "../services/resultat";
import Portrait from "./Portrait";

// Le résultat en petites colonnes, dans le même ordre que le tableau. Le style décide quand elles montent.
export default function ColonnesResultat({ election }) {
  const { lignes } = preparerResultat(election);
  const maximum = Math.max(1, lignes[0].voix);
  return (
    <div className="colonnes">
      {lignes.map(({ nom, voix }, i) => (
        <div key={nom} style={{ "--hauteur": `${(voix / maximum) * 84}px`, "--retard": `${i * 90}ms` }}>
          {voix}
          <span className="colonne" />
          <Portrait nom={nom} />
        </div>
      ))}
    </div>
  );
}
