// Messages affichés pour chaque erreur du contrat (contrat_interface.md, parties 6.7 et 8).
const MESSAGES = {
  NonAutorise: "Vous n'avez pas le droit de faire cette action",
  MauvaiseEtape: "Cette action n'est pas possible maintenant",
  VoteFerme: "Le vote n'est pas ouvert",
  VoteEncoreOuvert: "Le vote n'est pas encore terminé",
  DoubleVote: "Vous avez déjà voté",
  PreuveInvalide: "La preuve est invalide",
  DejaFait: "Vous avez déjà fait cette action",
  DejaInscrit: "Cet électeur est déjà inscrit",
  ListePleine: "La liste est pleine",
  ClesManquantes: "Il manque la clé d'un scrutateur",
  PartsManquantes: "Il manque la part d'un scrutateur",
  ResultatFaux: "Le résultat proposé est faux",
  ParametresInvalides: "Vérifiez les informations saisies",
  DemandeInvalide: "Vérifiez les informations saisies",
  EnregistrementImpossible: "Le fichier n'a pas pu être enregistré. Réessayez, ou choisissez un autre dossier",
  CompteNonSignable: "Ce compte d'essai ne peut pas signer. Connectez MetaMask avec le compte de votre rôle",
  ReseauIndisponible: "Le réseau ne répond pas. Réessayez dans un instant",
  HistoriqueIndisponible: "Les anciens votes n'ont pas pu être relus. Ils sont toujours sur la blockchain. Réessayez dans un instant",
  // Erreurs trouvées par le site, avant tout envoi
  CnieInvalide: "Le numéro de CNIE contient seulement des lettres et des chiffres",
  CodeInvalide: "Ce code d'inscription n'est pas valide",
  LigneIncomplete: "Il manque le numéro de CNIE ou le code",
  CnieEnDouble: "Cette CNIE est déjà utilisée pour un autre électeur",
  NonInscrit: "Ce fichier et ce numéro ne correspondent à aucun inscrit",
  FichierSecretAgent: "C'est le fichier secret de l'électeur : il ne doit le donner à personne. Demandez son code d'inscription",
  ImageSansQr: "Aucun code QR lisible dans cette image",
  CameraRefusee: "La caméra est bloquée. Autorisez-la dans le navigateur, ou chargez le fichier",
  CameraIndisponible: "La caméra ne répond pas. Chargez plutôt le fichier",
  FichierInvalide: "Ce fichier n'est pas le bon fichier Votons",
  FichierAutreElection: "Ce fichier vient d'une autre élection",
  MauvaiseCle: "Cette clé n'est pas celle que vous avez publiée",
  RecuInvalide: "Ce numéro n'est pas complet. Il commence par 0x et contient 66 caractères",
  RecuIntrouvable: "Aucun vote ne porte ce numéro sur la blockchain. Vérifiez que vous l'avez copié en entier",
  PasUnVote: "Ce numéro existe, mais ce n'est pas celui d'un vote",
  PhotoInvalide: "Cette photo ne peut pas être lue. Essayez un fichier JPG ou PNG",
  // MetaMask
  MetaMaskAbsent: "MetaMask n'est pas installé dans ce navigateur. Il se trouve sur metamask.io",
  DemandeRefusee: "Vous avez refusé la demande dans MetaMask",
  DemandeEnAttente: "Une demande attend déjà votre réponse. Ouvrez MetaMask",
  ErreurMetaMask: "MetaMask n'a pas pu répondre. Réessayez",
  ElectionInconnue: "Cette élection n'existe pas",
  MetaMaskNecessaire: "Connectez MetaMask pour faire cette action",
  MetaMaskNonAutorise:
    "MetaMask n'a pas autorisé ce compte ou ce réseau pour ce site. Cliquez sur « Changer de compte » et cochez le compte, ou ouvrez MetaMask, puis Sites connectés",
  MetaMaskHistorique:
    "MetaMask garde l'historique d'une ancienne blockchain locale. Dans MetaMask : Paramètres, Outils de développement, supprimez les données d'activité et de nonce, puis réessayez",
  MetaMaskReseau:
    "MetaMask n'arrive pas à joindre la blockchain. Vérifiez l'adresse du réseau dans MetaMask (en local : http://127.0.0.1:8545)",
  OfficielsIncomplets: "Il faut 1 agent, 3 responsables, et 1 ou 3 scrutateurs. Une ligne par personne, par exemple : Agent ; 0x...",
  ClePriveeDansFichier: "Ce fichier contient une clé privée. Ne la montrez à personne, et mettez seulement des adresses publiques",
  PreuveImpossible: "La preuve n'a pas pu être créée. Vérifiez vos informations",
  CalculIndisponible: "Le site ne répond plus, la preuve n'a pas pu être créée. Vérifiez votre connexion, puis réessayez",
};

export function messageErreur(code) {
  return MESSAGES[code] ?? "Une erreur est survenue. Réessayez";
}
