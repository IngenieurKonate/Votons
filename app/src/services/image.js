// Prépare la photo choisie par l'admin : carrée, petite, et sans les données cachées du fichier
// (lieu, appareil), car l'image est redessinée. Tout se fait dans le navigateur.
const COTE = 240; // pixels

// Plus grand carré au centre de l'image
export function cadrer(largeur, hauteur) {
  const cote = Math.min(largeur, hauteur);
  return { x: (largeur - cote) / 2, y: (hauteur - cote) / 2, cote };
}

// Fichier image -> adresse "data:image/jpeg;base64,..."
export async function reduirePhoto(fichier) {
  let image;
  try {
    image = await createImageBitmap(fichier);
  } catch {
    throw new Error("PhotoInvalide");
  }
  const { x, y, cote } = cadrer(image.width, image.height);
  const dessin = document.createElement("canvas");
  dessin.width = dessin.height = COTE;
  const crayon = dessin.getContext("2d");
  crayon.fillStyle = "#fff"; // fond des images transparentes
  crayon.fillRect(0, 0, COTE, COTE);
  crayon.drawImage(image, x, y, cote, cote, 0, 0, COTE, COTE);
  image.close();
  return dessin.toDataURL("image/jpeg", 0.85);
}
