// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

// Contrats très simples, seulement pour tester le relayeur.
// Les vrais contrats sont dans blockchain/contracts/.

struct Preuve {
    uint256[2] a;
    uint256[2][2] b;
    uint256[2] c;
}

contract FausseElection {
    error DoubleVote();
    error PreuveInvalide();
    error ErreurInconnueDuRelayeur();

    mapping(uint256 => bool) public nullifierUtilise;
    uint256 public nombreVotes;
    bytes32 public dernierVote; // empreinte de tout ce qui a été reçu

    // La fausse preuve est juste si a = [1, 2]
    function voter(Preuve calldata preuve, uint256 nullifier, uint256[4][10] calldata bulletin) external {
        if (nullifier == 999) revert ErreurInconnueDuRelayeur();
        if (nullifierUtilise[nullifier]) revert DoubleVote();
        if (preuve.a[0] != 1 || preuve.a[1] != 2) revert PreuveInvalide();
        nullifierUtilise[nullifier] = true;
        nombreVotes++;
        dernierVote = keccak256(abi.encode(preuve, nullifier, bulletin));
    }
}

contract FausseFactory {
    mapping(address => bool) public estElection;

    function ajouter(address election) external {
        estElection[election] = true;
    }
}
