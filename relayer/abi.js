// Seulement ce que le relayeur utilise dans les contrats (contrat_interface.md, partie 6).
export const ABI_FACTORY = ["function estElection(address) view returns (bool)"];

export const ABI_ELECTION = [
  `function voter(
    tuple(uint256[2] a, uint256[2][2] b, uint256[2] c) preuve,
    uint256 nullifier,
    uint256[4][10] bulletin
  )`,
  // Avec ces lignes, ethers retrouve le nom de l'erreur quand le contrat refuse
  "error NonAutorise()",
  "error MauvaiseEtape()",
  "error VoteFerme()",
  "error VoteEncoreOuvert()",
  "error DoubleVote()",
  "error PreuveInvalide()",
  "error DejaFait()",
  "error DejaInscrit()",
  "error ListePleine()",
  "error ClesManquantes()",
  "error PartsManquantes()",
  "error ResultatFaux()",
  "error ParametresInvalides()",
];
