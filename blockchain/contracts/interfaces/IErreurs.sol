// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @title IErreurs : les 13 erreurs de Votons (contrat d'interface, partie 6.7)
/// @notice Partagées par Election et ElectionFactory : ainsi, une erreur levée pendant la création
///         d'une élection figure aussi dans l'ABI de la Factory, et le site peut la traduire.
interface IErreurs {
    /// Vous n'avez pas le droit de faire cette action
    error NonAutorise();
    /// Cette action n'est pas possible maintenant
    error MauvaiseEtape();
    /// Le vote n'est pas ouvert
    error VoteFerme();
    /// Le vote n'est pas encore terminé
    error VoteEncoreOuvert();
    /// Vous avez déjà voté
    error DoubleVote();
    /// La preuve est invalide
    error PreuveInvalide();
    /// Vous avez déjà fait cette action
    error DejaFait();
    /// Cet électeur est déjà inscrit
    error DejaInscrit();
    /// La liste est pleine
    error ListePleine();
    /// Il manque la clé d'un scrutateur
    error ClesManquantes();
    /// Il manque la part d'un scrutateur
    error PartsManquantes();
    /// Le résultat proposé est faux
    error ResultatFaux();
    /// Vérifiez les informations saisies
    error ParametresInvalides();
}
