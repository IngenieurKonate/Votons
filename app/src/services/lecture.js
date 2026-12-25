// Lire la blockchain sans jamais rester bloqué : une limite de temps, un service de secours,
// et une seule lecture à la fois.
export const LIMITE = 8000; // millisecondes laissées à chaque service

// Nos erreurs portent un nom, comme « ElectionInconnue » : c'est une vraie réponse, pas une panne
export const estNommee = (erreur) => !erreur.code && /^[A-Z][A-Za-z]+$/.test(erreur.message ?? "");

function avecLimite(promesse, limite) {
  let minuterie;
  const fin = new Promise((_, refuser) => {
    minuterie = setTimeout(() => refuser(new Error("limite de temps dépassée")), limite);
  });
  return Promise.race([promesse, fin]).finally(() => clearTimeout(minuterie));
}

// `services` : les accès à la blockchain, le préféré en premier. Rend une fonction qui fait une lecture
// avec le premier qui répond. On garde ensuite celui qui a répondu, pour ne pas attendre deux fois.
export function creerInterroger(services, limite = LIMITE) {
  let prefere = 0;
  return async (action) => {
    const depart = prefere;
    let panne;
    for (let i = 0; i < services.length; i++) {
      const choisi = (depart + i) % services.length;
      try {
        const reponse = await avecLimite(action(services[choisi]), limite);
        prefere = choisi;
        return reponse;
      } catch (erreur) {
        // Un refus du contrat est une réponse. « Error » est le refus général d'une lecture groupée
        if ((erreur.revert && erreur.revert.name !== "Error") || estNommee(erreur)) throw erreur;
        panne = erreur;
      }
    }
    // La vraie cause reste visible dans la console du navigateur (F12)
    console.error("Votons, aucun service ne répond :", panne);
    throw new Error("ReseauIndisponible", { cause: panne });
  };
}

// Suit une lecture répétée. Une lecture commencée va toujours au bout, et son résultat est publié :
// { donnees } ou { erreur }. Ainsi, une blockchain lente ralentit la page mais ne la bloque pas.
export function creerSuivi(lire, publier) {
  let enCours = false;
  let aRefaire = false;
  let arrete = false;

  // `minuterie` : simple relecture régulière, inutile si une lecture est déjà en cours. Sinon les données
  // viennent de changer, et la lecture en cours a pu partir trop tôt : on relit juste après elle.
  async function demander({ minuterie = false } = {}) {
    if (enCours) {
      aRefaire ||= !minuterie;
      return;
    }
    enCours = true;
    do {
      aRefaire = false;
      const lu = await lire().then(
        (donnees) => ({ donnees }),
        (erreur) => ({ erreur: erreur.message }),
      );
      if (arrete) return;
      publier(lu);
    } while (aRefaire);
    enCours = false;
  }

  return { demander, arreter: () => (arrete = true) };
}

// L'état affiché après une lecture. Si une relecture échoue, on garde ce qui est à l'écran :
// une courte panne ne doit pas effacer un formulaire en cours.
export const etatSuivant = (avant, cle, lu) =>
  lu.erreur && avant.cle === cle && avant.donnees ? avant : { cle, ...lu };
