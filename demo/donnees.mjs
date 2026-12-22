// L'élection fictive de la démo (document de cadrage, partie 2.6).
// Tous les noms et numéros de CNIE sont inventés.
export const ELECTION = {
  nom: "Élection municipale de la commune de Tétouan",
  candidats: ["Yassine A.", "Salma T.", "Omar B.", "Nadia K."],
};

const [YASSINE, SALMA, OMAR, NADIA, BLANC] = [0, 1, 2, 3, 4];

// `choix` est le numéro de la case. Awa n'en a pas : elle vote en direct devant le jury.
// Les 19 votes donnent 6 voix à Yassine et 6 à Salma : le vote d'Awa départage les deux.
export const ELECTEURS = [
  { nom: "Awa", cnie: "AB123456" },
  { nom: "Bilal", cnie: "LX204517", choix: YASSINE },
  { nom: "Chaimae", cnie: "LX310862", choix: SALMA },
  { nom: "Driss", cnie: "LX118735", choix: OMAR },
  { nom: "Fatima", cnie: "LX427091", choix: SALMA },
  { nom: "Ghali", cnie: "LX256348", choix: YASSINE },
  { nom: "Hind", cnie: "LX389204", choix: NADIA },
  { nom: "Ismail", cnie: "LX147650", choix: YASSINE },
  { nom: "Jihane", cnie: "LX492817", choix: SALMA },
  { nom: "Kamal", cnie: "LX235976", choix: BLANC },
  { nom: "Lamia", cnie: "LX361429", choix: SALMA },
  { nom: "Mehdi", cnie: "LX178503", choix: OMAR },
  { nom: "Najat", cnie: "LX440268", choix: YASSINE },
  { nom: "Othmane", cnie: "LX293714", choix: YASSINE },
  { nom: "Rania", cnie: "LX325680", choix: NADIA },
  { nom: "Soufiane", cnie: "LX186147", choix: SALMA },
  { nom: "Tarik", cnie: "LX408935", choix: OMAR },
  { nom: "Wafae", cnie: "LX272391", choix: YASSINE },
  { nom: "Youssef", cnie: "LX354826", choix: SALMA },
  { nom: "Zineb", cnie: "LX419057", choix: NADIA },
];
