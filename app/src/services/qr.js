// Lit un code QR dans une image ou une vidéo. Tout se fait dans le navigateur : rien n'est envoyé.
import jsQR from "jsqr";

function chercher(source, largeur, hauteur, cote) {
  const echelle = Math.min(1, cote / Math.max(largeur, hauteur));
  const toile = document.createElement("canvas");
  toile.width = Math.max(1, Math.round(largeur * echelle));
  toile.height = Math.max(1, Math.round(hauteur * echelle));
  const dessin = toile.getContext("2d", { willReadFrequently: true });
  dessin.fillStyle = "#fff"; // une image transparente serait lue sur fond noir
  dessin.fillRect(0, 0, toile.width, toile.height);
  dessin.drawImage(source, 0, 0, toile.width, toile.height);
  const { data } = dessin.getImageData(0, 0, toile.width, toile.height);
  return jsQR(data, toile.width, toile.height)?.data;
}

// Le texte du code QR visible par la caméra, ou rien
export const lireQrVideo = (video) =>
  video.videoWidth ? chercher(video, video.videoWidth, video.videoHeight, 640) : undefined;

// Le texte du code QR d'une image. Plusieurs tailles : une grande photo se lit parfois mieux réduite.
export async function lireQrImage(fichier) {
  let image;
  try {
    image = await createImageBitmap(fichier);
  } catch {
    throw new Error("ImageSansQr");
  }
  try {
    for (const cote of [800, 1600, 400]) {
      const texte = chercher(image, image.width, image.height, cote);
      if (texte) return texte;
    }
  } finally {
    image.close();
  }
  throw new Error("ImageSansQr");
}
