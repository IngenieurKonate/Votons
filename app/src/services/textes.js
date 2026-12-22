// "8213...4471" : début et fin d'un long nombre
export const abreger = (texte) =>
  texte.length <= 11 ? texte : `${texte.slice(0, 4)}...${texte.slice(-4)}`;

// "0x5aAeb...BeAed" : assez de caractères pour reconnaître son compte dans MetaMask
export const abregerAdresse = (adresse) => `${adresse.slice(0, 7)}...${adresse.slice(-5)}`;

// "1 inscrit", "2 inscrits". En français, 0 s'écrit au singulier.
export const compter = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;
