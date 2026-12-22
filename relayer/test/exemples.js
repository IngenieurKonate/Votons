// Une demande bien écrite. Les nombres n'ont pas de sens : les faux contrats ne les vérifient pas.
export const SITE = "http://localhost:5173";
export const ELECTION = "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed";

export const demande = (changements) => ({
  election: ELECTION,
  preuve: {
    a: ["1", "2"],
    b: [
      ["3", "4"],
      ["5", "6"],
    ],
    c: ["7", "8"],
  },
  nullifier: "42",
  bulletin: Array.from({ length: 10 }, (_, i) => [0, 1, 2, 3].map((j) => String(100 + 4 * i + j))),
  ...changements,
});
