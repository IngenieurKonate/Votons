// Remplit le formulaire avec l'élection de la démo, pour tester vite.
// Sans `comptes`, les adresses sont inventées. En local, ce sont les comptes de test de Hardhat,
// et le vote s'ouvre tout de suite pour pouvoir essayer.
const adresse = (n) => "0x" + String(n).repeat(40);

// Date locale au format du champ : "2026-12-21T18:30"
function dansJours(jours, heure) {
  const date = new Date();
  date.setDate(date.getDate() + jours);
  const deux = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${deux(date.getMonth() + 1)}-${deux(date.getDate())}T${heure}`;
}

function maintenant() {
  const date = new Date();
  const deux = (n) => String(n).padStart(2, "0");
  return `${dansJours(0, "00:00").slice(0, 11)}${deux(date.getHours())}:${deux(date.getMinutes())}`;
}

export const exempleTetouan = (comptes) => ({
  nom: "Élection municipale de la commune de Tétouan",
  candidats: ["Yassine A.", "Salma T.", "Omar B.", "Nadia K."],
  debutVote: comptes ? maintenant() : dansJours(1, "08:00"),
  finVote: dansJours(2, "18:00"),
  agent: comptes ? comptes[0] : adresse(1),
  responsables: comptes ? comptes.slice(1, 4) : [2, 3, 4].map(adresse),
  scrutateurs: comptes ? comptes.slice(4, 7) : [5, 6, 7].map(adresse),
});
