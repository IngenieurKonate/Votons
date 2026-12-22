const JOUR = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });
const COMPLET = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
});

// Les dates du contrat sont en secondes, celles de JavaScript en millisecondes.
export const dateComplete = (secondes) => COMPLET.format(secondes * 1000);

export const periode = (debut, fin) =>
  `du ${JOUR.format(debut * 1000)} au ${JOUR.format(fin * 1000)}`;
