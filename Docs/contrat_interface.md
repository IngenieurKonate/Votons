# Contrat d'interface de Votons

Ce fichier fixe ce que les parties s'échangent : les circuits (Michel), les contrats (Karamo), l'application et le relayeur (Bachirou). Si chacun le respecte, les parties s'assemblent sans surprise.

Toute modification demande l'accord d'un autre membre (voir [CONTRIBUTING.md](../CONTRIBUTING.md)).

## 1. Vue d'ensemble

| Qui donne | Quoi | À qui | Où |
|---|---|---|---|
| Michel | Fichiers de preuve | Application | `shared/zk/` |
| Michel | 2 vérificateurs Solidity | Karamo | `blockchain/contracts/` |
| Michel | Calculs communs | Tous | `shared/crypto/` |
| Karamo | Arbre de Merkle en JavaScript | Application, tests des circuits | `shared/crypto/` |
| Karamo | Adresses et ABI des contrats | Application, relayeur | `shared/contracts/` |
| Application | Vote chiffré et preuve | Relayeur | Requête `POST /votes` |
| Relayeur | Transaction `voter(...)` | Contrat | Blockchain |

Les fichiers cités dans ce document sont créés par leur auteur au moment où il les produit. On ne crée pas de fichiers vides à l'avance.

**CNIE** veut dire Carte Nationale d'Identité Électronique, la carte d'identité marocaine.

## 2. Les constantes

| Nom | Valeur | Signification |
|---|---|---|
| `PROFONDEUR` | 13 | Niveaux de l'arbre de Merkle |
| `MAX_ELECTEURS` | 8192 | 2^13 places |
| `MAX_CASES` | 10 | Cases du bulletin, vote blanc compris |
| `SEUIL_RESPONSABLES` | 2 | Validations nécessaires, sur 3 responsables |
| Nombre de scrutateurs | 1 puis 3 | 1 pour la première version, 3 pour la version finale |

**Courbe Baby Jubjub**, la même que dans circomlib :

- Équation : `a·x² + y² = 1 + d·x²·y²`, avec `a = 168700` et `d = 168696`.
- Point `G` (appelé `BASE8` dans circomlib) :
  - `x = 5299619240641551281634865583518297030282874472190772894086521144482721001553`
  - `y = 16950150798460657717958625567821834550301663161624707787222815936182638968203`
- Corps : `p = 21888242871839275222246405745257275088548364400416034343698204186575808495617`
- Ordre de `G` : `l = 2736030358979909402780800718157159386076813972158567259200215660948447373041`
- Point neutre, le « zéro » de l'addition : `(0, 1)`

## 3. Le format des données

- **Nombres :** `bigint` en JavaScript, `uint256` en Solidity. Dans un fichier JSON ou une requête, on écrit une chaîne décimale, par exemple `"12345"`. Un nombre JSON normal perdrait des chiffres.
- **Limite `p` :** tous les nombres donnés à un circuit sont plus petits que `p`. Pour un circuit, `n` et `n + p` sont le même nombre, mais pas pour Solidity.
- **Numéro de CNIE :** on enlève les espaces, on met en majuscules, on refuse tout ce qui n'est pas une lettre de A à Z ou un chiffre, puis on lit les caractères ASCII comme un seul grand nombre. Exemple : `ab 123456` devient `AB123456`, puis `0x4142313233343536`, soit `4702375052605404470`.
- **Point de la courbe :** `[x, y]`.
- **Case chiffrée :** `[Ax, Ay, Bx, By]`, où `A` et `B` sont les deux moitiés du chiffrement.
- **Dates :** en secondes (timestamp Unix).

**Ordre des cases :** les candidats dans l'ordre de création, à partir de 0, puis le vote blanc dans la dernière case utilisée.

| Case | 0 | 1 | 2 | 3 | 4 | 5 à 9 |
|---|---|---|---|---|---|---|
| Démo de Tétouan | Yassine A. | Salma T. | Omar B. | Nadia K. | Vote blanc | Non utilisées |

Ici, `nbCases = 5`.

## 4. Les formules

| Élément | Formule |
|---|---|
| Empreinte de la CNIE | `h = Poseidon(cnie)` |
| Empreinte du secret | `e = Poseidon(s)` |
| Feuille de l'arbre | `f = Poseidon(h, e)` |
| Nœud de l'arbre | `Poseidon(gauche, droite)` |
| Nullifier | `n = Poseidon(s, idElection)` |
| Clé publique d'un scrutateur | `PK_k = sk_k · G` |
| Clé publique de l'élection | `PK = PK_1 + PK_2 + PK_3` |
| Case `i` chiffrée | `A_i = r_i · G` et `B_i = v_i · G + r_i · PK` |
| Total d'une case | Somme des `A_i` et somme des `B_i` de tous les votes |
| Part de déchiffrement | `D_k = sk_k · (somme des A_i)` |
| Total déchiffré | `t · G = (somme des B_i) - D_1 - D_2 - D_3` |

`v_i` vaut 1 pour la case choisie et 0 pour les autres. `t` est le nombre de voix.

**Règles précises :**

- **Poseidon** est celui de circomlib, avec l'ordre des entrées écrit ci-dessus. `Poseidon(a, b)` et `Poseidon(b, a)` donnent deux résultats différents.
- **`s`** est un nombre aléatoire de 31 octets, créé avec `crypto.getRandomValues`. On crée un nouveau secret pour chaque élection.
- **`r_i` et `sk_k`** sont des nombres aléatoires entre 1 et `l - 1`. Chaque case a son propre `r_i`, jamais réutilisé.
- **Arbre de Merkle :** la première feuille a l'indice 0, et les places vides valent 0. Dans `directions`, 0 veut dire « je suis à gauche » et 1 « je suis à droite », en partant de la feuille.

## 5. Les circuits

Les données publiques sont toutes des **entrées**, déclarées dans l'ordre exact ci-dessous. Les circuits n'ont aucune sortie (`signal output`), car snarkjs les placerait en premier et décalerait tout.

### 5.1 `vote.circom`

**Données publiques : 46 nombres**

| Position | Nom | Contenu |
|---|---|---|
| 0 | `racine` | Racine de l'arbre |
| 1 | `idElection` | Numéro de l'élection |
| 2 | `nbCases` | Nombre de cases utilisées |
| 3 | `nullifier` | Jeton anti double vote |
| 4 et 5 | `pk[2]` | Clé publique de l'élection |
| 6 à 45 | `bulletin[10][4]` | Les 10 cases chiffrées. La case `i` commence à la position `6 + 4·i` |

**Données privées, qui ne quittent jamais le navigateur**

| Nom | Contenu |
|---|---|
| `secret` | `s` |
| `cnie` | Numéro de CNIE converti en nombre |
| `voisins[13]` | Empreintes voisines sur le chemin |
| `directions[13]` | 0 ou 1 à chaque niveau |
| `choix[10]` | Les `v_i` |
| `alea[10]` | Les `r_i` |

**Ce que le circuit vérifie**

1. La feuille calculée avec `cnie` et `secret` mène à `racine`.
2. `nullifier = Poseidon(secret, idElection)`.
3. Chaque `choix[i]` vaut 0 ou 1, et leur somme vaut 1.
4. Les cases à partir de `nbCases` valent 0.
5. Les 10 cases sont bien chiffrées avec `pk`, y compris celles qui ne sont pas utilisées.
6. Chaque `directions[i]` vaut 0 ou 1.

### 5.2 `decrypt.circom`

**Données publiques : 42 nombres**

| Position | Nom | Contenu |
|---|---|---|
| 0 et 1 | `pk[2]` | Clé publique **du scrutateur** (`PK_k`) |
| 2 à 21 | `A[10][2]` | Première moitié des 10 totaux chiffrés |
| 22 à 41 | `D[10][2]` | Les 10 parts de déchiffrement |

**Donnée privée :** `sk`, le morceau de clé du scrutateur.

**Ce que le circuit vérifie :** `pk = sk · G`, et `D[i] = sk · A[i]` pour les 10 cases.

Pour une case non utilisée, ou si personne n'a voté, `A[i]` et `D[i]` valent `(0, 1)`. Le circuit doit accepter ce cas.

**Ce circuit sert deux fois :**

1. **À la création,** pour prouver que le scrutateur connaît vraiment sa clé. On met `A[i] = G` et `D[i] = pk` dans les 10 cases.
2. **Au dépouillement,** pour prouver que ses parts sont justes.

La première preuve est indispensable. Sans elle, le dernier scrutateur pourrait choisir sa clé en fonction de celles des autres et déchiffrer tous les votes seul.

### 5.3 Fichiers produits

| Fichier | Destination |
|---|---|
| `vote.wasm`, `vote.zkey`, `vote.vkey.json` | `shared/zk/` |
| `decrypt.wasm`, `decrypt.zkey`, `decrypt.vkey.json` | `shared/zk/` |
| `VoteVerifier.sol`, `DecryptVerifier.sol` | `blockchain/contracts/` |

snarkjs appelle les deux contrats `Groth16Verifier`. Il faut les renommer `VoteVerifier` et `DecryptVerifier`.

Les fichiers d'un même circuit changent **toujours ensemble**.

## 6. Les contrats

### 6.1 Les étapes

| Valeur | Étape | Comment on passe à la suivante |
|---|---|---|
| 0 | `Creation` | L'admin ouvre les inscriptions, quand tous les scrutateurs ont publié leur clé |
| 1 | `Inscriptions` | L'admin ferme les inscriptions |
| 2 | `Validation` | Automatique à la 2e validation d'un responsable |
| 3 | `Vote` | L'admin ferme le vote quand il veut. Après `finVote`, n'importe qui peut le fermer |
| 4 | `Depouillement` | Automatique quand le résultat est accepté |
| 5 | `Resultat` | Fin |

On ne revient jamais en arrière. Si les responsables refusent la liste, ils ne valident pas, et l'admin crée une nouvelle élection.

### 6.2 Les types

```solidity
enum Etape { Creation, Inscriptions, Validation, Vote, Depouillement, Resultat }

struct Preuve {
    uint256[2] a;
    uint256[2][2] b;
    uint256[2] c;
}

struct Parametres {
    string nom;
    string[] candidats;       // 2 à 9, sans le vote blanc : le contrat l'ajoute
    address agent;
    address[3] responsables;
    address[] scrutateurs;    // 1 ou 3
    uint64 debutVote;
    uint64 finVote;
}
```

snarkjs inverse l'ordre des nombres de `b` pour Solidity. On utilise `groth16.exportSolidityCallData`, jamais une conversion à la main. Cette fonction donne des nombres en hexadécimal : l'application les écrit ensuite en décimal.

### 6.3 `ElectionFactory`

| Fonction | Effet |
|---|---|
| `creerElection(Parametres p) returns (address)` | Crée une élection. Celui qui appelle devient l'admin |
| `nombreElections() returns (uint256)` | Nombre d'élections créées |
| `elections(uint256 id) returns (address)` | Adresse d'une élection. Le premier `id` est 1 |
| `estElection(address) returns (bool)` | Vrai si l'élection vient de cette factory |

**Événement :** `ElectionCreee(uint256 indexed id, address adresse, address indexed admin, string nom)`

L'admin, l'agent, les responsables et les scrutateurs doivent avoir des adresses **toutes différentes** : 8 comptes MetaMask avec 3 scrutateurs, 6 avec un seul.

### 6.4 `Election` : les actions

| Fonction | Qui | Étape | Effet |
|---|---|---|---|
| `publierCle(uint256[2] pk, Preuve preuve)` | Scrutateur | `Creation` | Enregistre sa clé si la preuve est valide. Refuse une clé déjà publiée et la clé `(0, 1)` |
| `ouvrirInscriptions()` | Admin | `Creation` | Calcule `PK` et ouvre les inscriptions |
| `inscrire(uint256 feuille)` | Agent | `Inscriptions` | Ajoute la feuille et met à jour la racine. Refuse 0, les doublons et les valeurs à partir de `p` |
| `inscrirePlusieurs(uint256[] nouvelles)` | Agent | `Inscriptions` | Inscrit une liste en une transaction, avec les mêmes règles. Un seul refus annule toute la liste. 20 électeurs au plus à la fois, pour rester sous la limite de gaz |
| `fermerInscriptions()` | Admin | `Inscriptions` | Fige la liste |
| `validerListe()` | Responsable | `Validation` | Une validation par responsable |
| `voter(Preuve preuve, uint256 nullifier, uint256[4][10] bulletin)` | N'importe qui (le relayeur) | `Vote` | Vérifie puis ajoute le vote aux totaux |
| `fermerVote()` | Admin, ou n'importe qui après `finVote` | `Vote` | Arrête le vote et passe au dépouillement |
| `deposerPart(uint256[2][10] parts, Preuve preuve)` | Scrutateur | `Depouillement` | Enregistre ses parts si la preuve est valide |
| `publierResultat(uint256[] voix)` | N'importe qui | `Depouillement` | Publie si tous les totaux sont justes |

**Points importants :**

- **Dans `voter`,** le contrat prend lui-même `racine`, `idElection`, `nbCases` et `pk` dans sa mémoire. Il ne les reçoit jamais du relayeur, sinon un tricheur pourrait donner sa propre liste d'électeurs.
- **Dans `voter`,** le contrat refuse un nullifier à partir de `p`. Sinon, une personne pourrait revoter avec `nullifier + p` : la preuve resterait valable, mais le contrat croirait voir un nouvel électeur.
- **Les totaux chiffrés** commencent à `(0, 1)` dans les 10 cases, et jamais à `(0, 0)`, la valeur par défaut de Solidity. En partant de `(0, 0)`, l'addition donne toujours `(0, 0)` et tous les votes sont perdus.
- **Le contrat n'additionne que les cases utilisées,** de 0 à `nbCases - 1`. Les autres restent à `(0, 1)`.
- **Dans `voter`,** la date doit être entre `debutVote` (compris) et `finVote` (exclu).
- **Dans `fermerVote`,** l'admin peut fermer avant `finVote`, grâce au bouton « Fermer le vote » de sa page. Après `finVote`, tout le monde peut fermer, pour que le résultat ne dépende pas de l'admin. Un vote fermé ne peut pas être rouvert.
- **Dans `deposerPart`,** le contrat prend lui-même la clé du scrutateur et les totaux chiffrés.
- **Dans `publierResultat`,** `voix` a `nbCases` nombres. Le contrat vérifie `t · G` pour chaque case, et que la somme des voix est égale au nombre de votes.

### 6.5 `Election` : les lectures gratuites

| Fonction | Résultat |
|---|---|
| `id()`, `nom()`, `admin()`, `agent()` | Informations de l'élection |
| `candidats()` | Noms, avec « Vote blanc » en dernier |
| `responsables()`, `scrutateurs()` | Listes d'adresses |
| `nbCases()`, `debutVote()`, `finVote()` | Bulletin et dates |
| `etape()` | Étape, de 0 à 5 |
| `racine()`, `nombreInscrits()` | Arbre des inscrits |
| `feuilles()` | Toutes les feuilles, dans l'ordre |
| `nombreValidations()`, `aValide(address)` | Validation de la liste |
| `clePublique()` | `PK`, sous la forme `[x, y]` |
| `clePubliqueDe(address)` | Clé d'un scrutateur, `[0, 0]` si elle n'est pas publiée |
| `nullifierUtilise(uint256)` | Vrai si ce nullifier a déjà voté |
| `nombreVotes()` | Nombre de votes acceptés |
| `totauxChiffres()` | `uint256[4][10]` |
| `aDeposePart(address)` | Vrai si le scrutateur a déposé ses parts |
| `totauxDechiffres()` | `uint256[2][10]`, les points `t · G`, quand toutes les parts sont déposées |
| `resultat()` | Les voix par case, à l'étape `Resultat` |

### 6.6 Les événements

| Événement | Quand |
|---|---|
| `EtapeChangee(Etape etape)` | À chaque changement d'étape |
| `ClePubliee(address indexed scrutateur, uint256[2] pk)` | Clé publiée |
| `ElecteurInscrit(uint256 indexed indice, uint256 feuille)` | Inscription |
| `ListeValidee(address indexed responsable)` | Validation |
| `VoteAccepte(uint256 indexed nullifier, uint256[4][10] bulletin)` | Vote accepté |
| `PartDeposee(address indexed scrutateur, uint256[2][10] parts)` | Parts déposées |
| `ResultatPublie(uint256[] voix)` | Résultat |

Grâce à `VoteAccepte`, n'importe qui peut refaire l'addition des votes et la comparer à `totauxChiffres()`.

### 6.7 Les erreurs

| Erreur | Sens | Message pour l'utilisateur |
|---|---|---|
| `NonAutorise` | Mauvais rôle | Vous n'avez pas le droit de faire cette action |
| `MauvaiseEtape` | Action impossible à cette étape | Cette action n'est pas possible maintenant |
| `VoteFerme` | Avant `debutVote` ou après `finVote` | Le vote n'est pas ouvert |
| `VoteEncoreOuvert` | `fermerVote` appelé avant `finVote` par quelqu'un d'autre que l'admin | Le vote n'est pas encore terminé |
| `DoubleVote` | Nullifier déjà utilisé | Vous avez déjà voté |
| `PreuveInvalide` | La preuve est refusée, ou un nombre atteint `p` | La preuve est invalide |
| `DejaFait` | Clé, validation ou part déjà envoyée | Vous avez déjà fait cette action |
| `DejaInscrit` | Feuille déjà présente | Cet électeur est déjà inscrit |
| `ListePleine` | 8192 inscrits atteints | La liste est pleine |
| `ClesManquantes` | Un scrutateur n'a pas publié sa clé | Il manque la clé d'un scrutateur |
| `PartsManquantes` | Une part de déchiffrement manque | Il manque la part d'un scrutateur |
| `ResultatFaux` | Les totaux ne correspondent pas | Le résultat proposé est faux |
| `ParametresInvalides` | Dates, candidats, adresses ou valeurs incorrects | Vérifiez les informations saisies |

## 7. Les calculs communs (`shared/crypto/`)

| Fonction | Résultat | Auteur |
|---|---|---|
| `encoderCnie(texte)` | Numéro de CNIE en nombre | Michel |
| `creerSecret()` | `s` | Michel |
| `empreinteSecret(s)` | `e` | Michel |
| `calculerFeuille(cnie, e)` | `f` | Michel |
| `calculerNullifier(s, idElection)` | `n` | Michel |
| `creerCleScrutateur()` | `{ sk, pk }` | Michel |
| `chiffrerBulletin(numeroCase, pk)` | `{ bulletin, choix, alea }` | Michel |
| `calculerParts(sk, totauxChiffres)` | Les 10 parts `D` | Michel |
| `retrouverTotal(point, maximum)` | `t`, en essayant toutes les valeurs | Michel |
| `calculerRacine(feuilles)` | Racine de l'arbre | Karamo |
| `calculerChemin(feuilles, indice)` | `{ voisins, directions }` | Karamo |

`shared/crypto/valeurs_de_test.json` contient quelques entrées fictives et leurs résultats attendus : feuille, racine, nullifier, case chiffrée. Les circuits, les contrats et l'application doivent tous retrouver **exactement** ces valeurs.

## 8. Le relayeur

### `POST /votes`

**Demande :**

```json
{
  "election": "0x...",
  "preuve": {
    "a": ["...", "..."],
    "b": [["...", "..."], ["...", "..."]],
    "c": ["...", "..."]
  },
  "nullifier": "...",
  "bulletin": [["Ax", "Ay", "Bx", "By"], "... 10 cases au total"]
}
```

La preuve est déjà dans l'ordre attendu par Solidity. Le relayeur la transmet sans la modifier.

**Réponse :**

| Code | Contenu | Sens |
|---|---|---|
| 200 | `{ "transaction": "0x..." }` | Vote accepté par le contrat |
| 400 | `{ "erreur": "DemandeInvalide" }` | Données mal écrites ou élection inconnue |
| 409 | `{ "erreur": "DoubleVote" }` | Le contrat refuse. On renvoie le nom de son erreur (partie 6.7) |
| 503 | `{ "erreur": "ReseauIndisponible" }` | Blockchain injoignable ou plus d'ETH |

**Règles :**

- Il vérifie avec `estElection` que l'élection vient de notre factory.
- Il simule la transaction avant de l'envoyer, pour ne pas payer un vote refusé.
- Il n'enregistre ni l'adresse IP ni l'heure des demandes, pour protéger l'anonymat.
- S'il refuse un vote ou s'il est en panne, l'électeur peut appeler `voter` lui-même, avec un wallet neuf qui ne permet pas de le reconnaître.
- Il ne reçoit jamais le secret, la CNIE ou le choix de l'électeur.

## 9. Les fichiers

**Secret de l'électeur**, créé par le navigateur : `votons-secret-<idElection>.json`

```json
{ "version": 1, "election": "0x...", "idElection": "1", "secret": "..." }
```

Le numéro de CNIE n'y est pas : l'électeur le saisit au moment de voter.

**Clé du scrutateur**, créée sur son ordinateur : `votons-cle-<idElection>.json`

```json
{ "version": 1, "election": "0x...", "idElection": "1", "sk": "..." }
```

**Adresses des contrats :** `shared/contracts/adresses.json`

```json
{
  "31337": { "reseau": "local", "ElectionFactory": "0x...", "bloc": 0 },
  "11155111": { "reseau": "sepolia", "ElectionFactory": "0x...", "bloc": 0 }
}
```

`bloc` est le numéro du bloc de déploiement, pour chercher les événements à partir de là. Les ABI sont dans `shared/contracts/Election.json` et `shared/contracts/ElectionFactory.json`.

Les fichiers de secret et de clé ne vont **jamais** sur GitHub ni sur un serveur.

## 10. Le parcours complet

1. **Création :** l'admin appelle `creerElection`. Chaque scrutateur crée sa clé et appelle `publierCle`. L'admin appelle `ouvrirInscriptions`.
2. **Inscription :** le navigateur d'Awa crée `s` et affiche `e`. Awa donne `e` et sa carte à l'agent. La page de l'agent calcule `f` et appelle `inscrire(f)`.
3. **Contrôle par Awa :** son navigateur recalcule `f` et vérifie qu'elle est dans `feuilles()`. Si elle n'y est pas, Awa le signale avant la fermeture.
4. **Validation :** l'admin appelle `fermerInscriptions`. La page des responsables affiche le nombre d'inscrits et la liste des empreintes lue avec `feuilles()`. 2 responsables appellent `validerListe`.
5. **Vote :** Awa charge son fichier, saisit sa CNIE et choisit Salma T. (case 1). Son navigateur lit le contrat, chiffre le bulletin, crée la preuve et l'envoie à `POST /votes`. Le relayeur appelle `voter`.
6. **Dépouillement :** l'admin clique sur « Fermer le vote », ce qui appelle `fermerVote`. Chaque scrutateur appelle `deposerPart`.
7. **Résultat :** l'application lit `totauxDechiffres()`, retrouve les voix et appelle `publierResultat`. Le contrat vérifie et publie.

**Les doublons :** le contrat ne peut pas voir si la même personne est inscrite avec deux secrets, car il reçoit seulement la feuille. C'est l'agent qui le vérifie au moment de l'inscription.

## 11. Les cas à tester

| Essai | Résultat attendu |
|---|---|
| Voter deux fois avec le même secret | `DoubleVote` |
| Revoter avec `nullifier + p` | `PreuveInvalide` |
| Modifier un seul nombre du bulletin | `PreuveInvalide` |
| Voter avec un secret non inscrit | Impossible de créer la preuve |
| Choisir deux cases, ou une case non utilisée | Impossible de créer la preuve |
| Inscrire quelqu'un après la fermeture | `MauvaiseEtape` |
| Un seul responsable valide, ou valide deux fois | L'étape reste `Validation`, puis `DejaFait` |
| Voter après la fermeture | `MauvaiseEtape` |
| Quelqu'un d'autre que l'admin ferme avant `finVote` | `VoteEncoreOuvert` |
| Publier une clé avec une fausse preuve | `PreuveInvalide` |
| Déposer une fausse part | `PreuveInvalide` |
| Publier un faux résultat | `ResultatFaux` |
| Fermer sans aucun vote | Le résultat est 0 partout |
