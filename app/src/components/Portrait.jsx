import { initiales, trouverPhoto } from "../services/photos";

// Photo d'un candidat, ou ses initiales. `photo` remplace celle qui est connue pour ce nom. Le vote blanc garde un rond vide.
// Le nom est toujours écrit à côté : un lecteur d'écran n'a donc pas besoin du portrait.
export default function Portrait({ nom, photo }) {
  const adresse = photo ?? trouverPhoto(nom);
  if (adresse) return <img className="portrait" src={adresse} alt="" width="48" height="48" />;
  return (
    <span className="portrait" aria-hidden="true">
      {nom !== "Vote blanc" && initiales(nom)}
    </span>
  );
}
