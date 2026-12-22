// Le serveur web. Il n'écrit ni l'adresse IP, ni l'heure, ni le contenu des demandes.
import cors from "cors";
import express from "express";
import { demandeInvalide, ErreurRelayeur, lireDemande } from "./demande.js";

// `envoyer(demande)` transmet le vote et renvoie le numéro de transaction.
// `sites` est la liste des adresses de notre site, par exemple ["http://localhost:5173"].
export function creerApp({ envoyer, sites }) {
  const app = express();
  app.disable("x-powered-by");

  // Pour réveiller le serveur avant la démo et vérifier qu'il tourne
  app.get("/", (_demande, reponse) => {
    reponse.json({ etat: "pret" });
  });

  app.use("/votes", cors({ origin: sites, methods: ["POST"] }));

  app.post(
    "/votes",
    (demande, _reponse, suite) => {
      if (!sites.includes(demande.headers.origin)) throw demandeInvalide();
      suite();
    },
    express.json({ limit: "20kb" }),
    async (demande, reponse) => {
      reponse.json({ transaction: await envoyer(lireDemande(demande.body)) });
    },
  );

  // Express appelle cette fonction pour toute erreur, même dans une fonction async
  app.use((erreur, _demande, reponse, _suite) => {
    // Corps illisible ou trop gros : erreur 4xx venant d'express.json
    const connue =
      erreur instanceof ErreurRelayeur
        ? erreur
        : erreur.status < 500
          ? demandeInvalide()
          : new ErreurRelayeur(503, "ReseauIndisponible");
    if (connue.statut === 503) console.error("Vote non envoyé :", erreur.code ?? erreur.message);
    reponse.status(connue.statut).json({ erreur: connue.message });
  });

  return app;
}
