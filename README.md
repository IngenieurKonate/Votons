<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=16112A&height=120&section=header" width="100%" alt="" />

<br/>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="Docs/assets/votons_logotype_sombre.svg" />
  <img src="Docs/assets/votons_logotype_clair.svg" width="320" alt="Votons" />
</picture>

### Votez en secret. Vérifiez au grand jour.

Vote électronique décentralisé, anonyme et vérifiable sur Ethereum.

<img src="https://readme-typing-svg.demolab.com?font=Mona+Sans&weight=700&size=22&pause=1200&color=8A2BE2&center=true&vCenter=true&width=640&lines=Une+personne%2C+une+voix.;Un+vote+qui+reste+secret.;Un+r%C3%A9sultat+que+tout+le+monde+peut+v%C3%A9rifier." alt="Une personne, une voix. Un vote qui reste secret. Un résultat que tout le monde peut vérifier." />

<br/>

![Solidity](https://img.shields.io/badge/Solidity-16112A?style=for-the-badge&logo=solidity&logoColor=white)
![Ethereum](https://img.shields.io/badge/Ethereum_Sepolia-16112A?style=for-the-badge&logo=ethereum&logoColor=white)
![Circom](https://img.shields.io/badge/Circom_2.2.3-16112A?style=for-the-badge)
![snarkjs](https://img.shields.io/badge/snarkjs_·_Groth16-16112A?style=for-the-badge)
![Hardhat](https://img.shields.io/badge/Hardhat_2.30-16112A?style=for-the-badge)
<br/>
![React](https://img.shields.io/badge/React_19-16112A?style=for-the-badge&logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite_7-16112A?style=for-the-badge&logo=vite&logoColor=white)
![ethers.js](https://img.shields.io/badge/ethers.js_6-16112A?style=for-the-badge)
![Node.js](https://img.shields.io/badge/Node.js_24-16112A?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express_5-16112A?style=for-the-badge&logo=express&logoColor=white)

![Dernier commit](https://img.shields.io/github/last-commit/IngenieurKonate/Votons?style=flat-square&label=dernier%20commit&color=5E5873&labelColor=16112A)
![Taille](https://img.shields.io/github/repo-size/IngenieurKonate/Votons?style=flat-square&label=taille&color=5E5873&labelColor=16112A)
![Statut](https://img.shields.io/badge/statut-version%20finale-5E5873?style=flat-square&labelColor=16112A)

</div>

---

## La vidéo de présentation

<div align="center">

<a href="https://youtu.be/Q1asQt196Ss">
  <img src="Docs/assets/video_miniature.jpg" width="85%" alt="Regarder la vidéo de présentation de Votons sur YouTube (1 min 16)" />
</a>

<sub>1 min 16 · le parcours d'Awa, de l'inscription au résultat publié · <a href="https://youtu.be/Q1asQt196Ss">voir sur YouTube</a></sub>

</div>

---

## Le problème

Quand on vote en ligne, une seule personne reçoit les bulletins et annonce le résultat. Il faut la croire sur parole.

Le vote électronique doit tenir deux exigences qui se contredisent : **prouver que le résultat est juste**, et **garantir que personne ne sait qui a voté quoi**.

## La promesse

Avec Votons, **personne n'a besoin d'être cru**, pas même l'organisateur. Les règles du vote sont écrites dans un contrat publié sur Ethereum : une fois déployé, personne ne peut effacer un vote ni modifier le total en cachette, et chacun peut relire toutes les opérations.

<div align="center">

| | Engagement | Comment il est tenu |
|:---:|:---|:---|
| **01** | **Une personne, une voix** | Seuls les inscrits votent, une seule fois. Un jeton unique par électeur (le *nullifier*) trahit toute tentative de double vote. |
| **02** | **Un vote secret** | Le choix part chiffré et n'est jamais ouvert : seul le total est déchiffré, par 3 scrutateurs ensemble. |
| **03** | **Un résultat vérifiable** | Les votes chiffrés, les totaux et le résultat sont publics. Tout le monde peut contrôler le comptage. |

</div>

Votons n'est pas un programme écrit pour une seule élection. Une commune, une association ou une entreprise y crée la sienne en saisissant un nom, des candidats et des dates, sans rien reprogrammer. Une élection compte jusqu'à **9 candidats plus le vote blanc**, et jusqu'à **8 192 électeurs**.

---

## Le parcours d'Awa

Awa habite Tétouan et vote pour l'élection du maire. Elle n'a besoin ni de wallet ni d'ETH.

```mermaid
flowchart TB
    subgraph AVANT["Avant le vote : on prépare la liste"]
        direction LR
        A["<b>1 · Création</b><br/>l'admin saisit l'élection,<br/>les scrutateurs créent la clé"] --> B["<b>2 · Inscription</b><br/>Awa crée son secret<br/>et passe chez l'agent"]
        B --> C["<b>3 · Validation</b><br/>2 responsables sur 3<br/>valident, la liste est figée"]
    end

    subgraph PENDANT["Le vote, puis le résultat"]
        direction LR
        D["<b>4 · Vote</b><br/>chiffré, prouvé,<br/>transmis par le relayeur"] --> E["<b>5 · Dépouillement</b><br/>les 3 scrutateurs<br/>ouvrent le total"]
        E --> F["<b>6 · Résultat</b><br/>publié et vérifiable<br/>par tous"]
    end

    AVANT ==> PENDANT

    classDef etape fill:#F5F4F8,stroke:#16112A,stroke-width:1.5px,color:#16112A
    classDef verifie fill:#8A2BE2,stroke:#8A2BE2,color:#FFFFFF
    class A,B,C,D,E etape
    class F verifie
    style AVANT fill:#E2DEEA,stroke:#E2DEEA,color:#16112A
    style PENDANT fill:#E2DEEA,stroke:#E2DEEA,color:#16112A
```

Après son vote, Awa reçoit **un reçu** : le numéro de la transaction qui prouve que sa voix est entrée dans le compte. Une fois la liste validée, elle est figée : plus personne ne peut ajouter un électeur, même l'administrateur. Et pendant le vote, personne ne voit de résultat partiel.

<details>
<summary><b>Qui sait quoi ?</b></summary>

<br/>

| | Ce qu'il sait | Ce qu'il ne peut pas savoir |
|:---|:---|:---|
| **L'agent d'inscription** | Qu'Awa est inscrite | Si elle a voté, et pour qui |
| **Les scrutateurs** | Le total des voix | Le choix de chaque électeur |
| **Tout le monde** | Le nombre de votes et le résultat | Qui a voté pour qui |

</details>

<details>
<summary><b>Les acteurs et leurs rôles</b></summary>

<br/>

Le pouvoir est découpé : celui qui inscrit ne valide pas seul, celui qui crée l'élection ne compte pas les votes, et celui qui déchiffre ne peut pas le faire seul.

| Acteur | Ce qu'il fait |
|:---|:---|
| **Administrateur** | Crée l'élection (nom, candidats, dates). Désigne l'agent, les responsables et les scrutateurs. |
| **Agent d'inscription** | Vérifie la carte d'identité et inscrit l'électeur. Il ne connaît jamais son secret. |
| **3 responsables** | Valident la liste des inscrits avant le vote. Il en faut 2 sur 3. |
| **3 scrutateurs** | Préparent chacun un morceau de la clé, puis déchiffrent ensemble le total. Il faut les 3. |
| **Électeur** | Crée son secret, s'inscrit, puis vote de façon anonyme. |
| **Relayeur** | Transmet le vote au contrat et paie les frais, pour que l'adresse de l'électeur n'apparaisse pas. |
| **N'importe qui** | Consulte le contrat, les votes chiffrés et le résultat, et vérifie le comptage. |

</details>

---

## Sous le capot

Trois parties : une **application web** (React) avec une page par rôle, un **relayeur** (Node.js) qui transmet les votes, et des **contrats** (Solidity) sur Ethereum. Les officiels signent leurs actions avec MetaMask ; l'électeur passe par le relayeur pour rester anonyme.

```mermaid
flowchart TB
    subgraph QUI["Les acteurs"]
        direction LR
        OFF(["<b>Les officiels</b><br/>admin · agent<br/>responsables · scrutateurs"])
        AWA(["<b>Awa</b>, l'électrice<br/>ni wallet ni ETH"])
        PR(["<b>N'importe qui</b><br/>lit et vérifie<br/>le résultat"])
        OFF ~~~ AWA ~~~ PR
    end

    subgraph SITE["Le site web et le relayeur"]
        direction LR
        PO["<b>Pages des officiels</b><br/>créer, inscrire,<br/>valider, déchiffrer"]
        PO ~~~ PV["<b>Page de vote</b><br/>secret, chiffrement,<br/>preuve ZK"] --> REL["<b>Relayeur</b><br/>transmet le vote<br/>et paie les frais"]
    end

    subgraph CHAIN["Ethereum · Sepolia"]
        direction LR
        FAC["<b>ElectionFactory</b><br/>crée les élections"] --> EL["<b>Contrat Election</b><br/>rôles · arbre de Merkle<br/>nullifiers · totaux chiffrés"]
        EL -.-> VV["<b>Vérificateur de vote</b><br/>Groth16"]
        EL -.-> VD["<b>Vérificateur de<br/>déchiffrement</b><br/>Groth16"]
    end

    QUI ==> SITE
    SITE ==>|"transactions signées et votes relayés"| CHAIN

    classDef bloc fill:#F5F4F8,stroke:#16112A,stroke-width:1.5px,color:#16112A
    classDef sombre fill:#16112A,stroke:#16112A,color:#F5F4F8
    classDef verifie fill:#8A2BE2,stroke:#8A2BE2,color:#FFFFFF
    class OFF,AWA,PR,PO,PV,REL,FAC bloc
    class EL sombre
    class VV,VD verifie
    style QUI fill:#E2DEEA,stroke:#E2DEEA,color:#16112A
    style SITE fill:#E2DEEA,stroke:#E2DEEA,color:#16112A
    style CHAIN fill:#E2DEEA,stroke:#E2DEEA,color:#16112A
```

<details>
<summary><b>Les décisions techniques, et pourquoi</b></summary>

<br/>

| Brique | Pourquoi | Outil |
|:---|:---|:---|
| **Arbre de Merkle** (13 niveaux, 8 192 places) | Résume la liste des inscrits en une seule empreinte, la racine. Awa prouve qu'elle y figure sans dire où. | Solidity + Circom |
| **Hash Poseidon** | Fabrique les empreintes ; conçu pour coûter peu dans une preuve ZK. | circomlib |
| **Nullifier** | Jeton unique par électeur et par élection. S'il réapparaît, c'est un double vote. | Circom |
| **Chiffrement ElGamal** (courbe Baby Jubjub) | Les votes chiffrés s'additionnent sans être ouverts. | Circom + Solidity |
| **Déchiffrement en 3 parts** | Aucun scrutateur ne peut ouvrir le total seul. Chacun prouve que sa part est honnête. | Circom |
| **Groth16** | Preuves petites et peu chères à vérifier sur la blockchain. | snarkjs |
| **Relayeur** | Awa n'a ni wallet ni adresse visible : le relayeur paie les frais à sa place. | Node.js, Express |
| **ElectionFactory** | Crée n'importe quelle élection à la demande, sans reprogrammer. | Solidity |

</details>

<details>
<summary><b>Les formules</b></summary>

<br/>

`s` est le secret de l'électeur, `G` un point fixe de la courbe Baby Jubjub, `id` le numéro de l'élection.

```text
empreinte de la CNIE       h  = Poseidon(numéro de CNIE)
empreinte du secret        e  = Poseidon(s)              donnée à l'agent
feuille de l'arbre         f  = Poseidon(h, e)           enregistrée par l'agent
nullifier                  n  = Poseidon(s, id)
clé publique commune       PK = PK1 + PK2 + PK3          une part par scrutateur
case i du bulletin         Ci = (ri·G, vi·G + ri·PK)     vi ∈ {0, 1}, ri aléatoire
```

Le bulletin compte 10 cases : la case choisie vaut 1, toutes les autres valent 0.

La preuve de vote montre au contrat, sans rien révéler d'autre, que l'électeur :

1. connaît un secret et un numéro de CNIE dont la feuille est dans l'arbre de racine publique ;
2. a calculé correctement son nullifier pour **cette** élection ;
3. a rempli **exactement une case** parmi celles de l'élection ;
4. a chiffré chaque case avec la clé publique de l'élection.

Si quelqu'un modifie le moindre chiffre du vote en route, la preuve devient invalide et le contrat refuse.

</details>

<details>
<summary><b>Ce qui est public, ce qui reste privé</b></summary>

<br/>

| Sur la blockchain (public) | Jamais sur la blockchain |
|:---|:---|
| Les feuilles de l'arbre et sa racine | Le numéro de CNIE en clair |
| Le nombre d'inscrits | Le secret de l'électeur |
| Les nullifiers déjà utilisés | Le choix de l'électeur en clair |
| Les votes chiffrés et les totaux chiffrés | L'adresse ou l'identité de l'électeur |
| Les clés publiques des scrutateurs | Les morceaux secrets de la clé |
| Le résultat final | La liste des CNIE inscrites, gardée hors ligne par l'agent |

</details>

<details>
<summary><b>Le dépouillement avec 3 scrutateurs</b></summary>

<br/>

Pendant le vote, le contrat additionne les votes chiffrés case par case : il obtient un total chiffré par candidat, sans jamais rien déchiffrer. À la clôture :

1. Chaque scrutateur `k` calcule sa part `Dk = skk · (première moitié du total chiffré)` avec son morceau secret, et une preuve ZK que ce calcul est honnête. Il ne montre jamais `skk`.
2. Le contrat vérifie les 3 preuves et retire les 3 parts du total : il obtient `t · G`, où `t` est le nombre de voix.
3. Comme `t` est petit (au plus 8 192), on le retrouve hors de la blockchain en essayant toutes les valeurs. Le contrat vérifie que `t · G` correspond, puis publie `t`.

</details>

---

## La démonstration : la commune de Tétouan

Pour la démonstration, Votons organise une **élection fictive du maire de la commune de Tétouan**.

| Élément | Valeur |
|:---|:---|
| Bulletin | 4 candidats fictifs (Yassine A., Salma T., Omar B., Nadia K.) et le vote blanc |
| Électeurs | Une vingtaine d'électeurs fictifs, avec des numéros de CNIE inventés |
| Rôles | Administrateur, agent, 3 responsables et 3 scrutateurs, tenus par l'équipe |
| Réseau | Sepolia. Contrat [`ElectionFactory`](https://sepolia.etherscan.io/address/0xDD231062174d4fb4380917775DfCe423ad012f2A). Une blockchain locale sert aux essais |

> Tous les noms et numéros sont inventés : ni vrais partis, ni vrais candidats, ni vraies cartes d'identité.

---

## Structure du dépôt

```text
Votons/
├── circuits/                  Règles des preuves (Circom)
│   ├── src/                   Circuits de vote et de déchiffrement
│   ├── scripts/               Compilation, création des clés, vérification de la cérémonie
│   ├── test/                  Tests des circuits
│   ├── bin/                   Programme Circom, sur votre ordinateur seulement
│   └── build/                 Fichiers de travail et ptau, sur votre ordinateur seulement
│
├── blockchain/                Contrats intelligents (Solidity)
│   ├── contracts/             Élections, votes et vérification des preuves
│   │   ├── interfaces/        Erreurs et fonctions attendues des vérificateurs
│   │   ├── lib/               Arbre de Merkle et courbe Baby Jubjub
│   │   └── test/              Faux contrats, pour les tests seulement
│   ├── scripts/deployer.js    Mise en ligne des contrats, en local ou sur Sepolia
│   ├── test/                  Tests des contrats
│   ├── hardhat.config.js      Réglages de Solidity et des réseaux
│   └── .env.example           Modèle : clé de déploiement et adresse de Sepolia
│
├── app/                       Site web (React)
│   ├── public/                Logo et icônes du site
│   ├── src/
│   │   ├── pages/             Une page par rôle : admin, agent, électeur...
│   │   ├── components/        Éléments réutilisés : boutons, urne, coffre, reçu...
│   │   ├── services/          Lien avec les preuves, MetaMask, les contrats et le relayeur
│   │   ├── photos/            Photos des candidats, retrouvées par leur nom
│   │   ├── styles/            Couleurs, polices et mise en page
│   │   ├── App.jsx            Les adresses des pages
│   │   └── main.jsx           Démarrage du site
│   ├── test/                  Tests du site
│   ├── circomlibjs.js         Version de circomlibjs pour le navigateur
│   ├── index.html             Page de départ et écran de chargement
│   ├── vite.config.js         Réglages de Vite et des tests
│   └── .env.example           Modèle : réseau et adresse du relayeur
│
├── relayer/                   Serveur qui transmet les votes et paie les frais
│   ├── serveur.js             Démarrage et réglages
│   ├── app.js                 L'adresse POST /votes et ses réponses
│   ├── demande.js             Vérifie la forme de la demande
│   ├── envoi.js               Simule le vote, puis l'envoie au contrat
│   ├── abi.js                 Fonctions des contrats utilisées
│   ├── test/                  Tests du relayeur, sur une blockchain locale
│   └── .env.example           Modèle : clé du wallet, réseau, sites autorisés
│
├── shared/                    Ce que les parties partagent
│   ├── crypto/                Calculs communs : empreintes, chiffrement, arbre
│   ├── zk/                    Clés et programmes qui créent les preuves, récit de la cérémonie
│   └── contracts/             Adresses et fonctions des contrats
│
├── tests_complets/            Tests du système entier, de l'inscription au résultat
│
├── demo/                      Élection de démonstration de Tétouan
│   ├── donnees.mjs            Candidats et 20 électeurs fictifs
│   ├── demarrer.mjs           Démarre tout en local avec une seule commande
│   ├── preparer.mjs           Prépare l'élection : 20 inscrits et 19 votes
│   ├── scenario.md            Déroulé de la présentation
│   └── .env.example           Modèle : réseau, relayeur et site
│
├── Docs/
│   ├── Project_proposal.md         Sujet du professeur
│   ├── Document_de_cadrage.pdf     Le projet expliqué, les tâches et le planning (source : .tex)
│   ├── PRD.md                      Ce que fait l'application, page par page
│   ├── contrat_interface.md        Ce que les parties s'échangent
│   ├── assets/                     Logo et visuels du README
│   ├── marque/                     Charte de marque (PDF) et logos
│   └── rapport/                    Rapport final (PDF), sa source LaTeX et ses images
│
├── package.json               Dépendances, aux versions figées, et commandes
├── package-lock.json          Versions exactes de toutes les dépendances
├── render.yaml                Mise en ligne du relayeur sur Render
├── vercel.json                Mise en ligne du site sur Vercel
├── .gitignore                 Fichiers qui ne vont jamais sur GitHub
├── CONTRIBUTING.md            Règles de travail et commandes Git
└── README.md                  Ce fichier
```

---

## Prise en main

**À installer avant :** [Git](https://git-scm.com), [Node.js 24](https://nodejs.org) et, pour les officiels, [MetaMask](https://metamask.io).

```bash
git clone https://github.com/IngenieurKonate/Votons.git
cd Votons
npm ci
```

### Sur Sepolia

Le site lit déjà les contrats en ligne :

```bash
npm run site
```

Il s'ouvre sur http://localhost:5173. Pour voter, il faut aussi le relayeur. Copier `relayer/.env.example` vers `relayer/.env`, y mettre la clé d'un wallet de test, `RPC_URL=https://ethereum-sepolia-rpc.publicnode.com` et `RESEAU=11155111`, puis :

```bash
npm run relayeur
```

### En local, sans Internet ni ETH

Une seule commande démarre la blockchain, les contrats, le relayeur et le site :

```bash
npm run votons
```

Le site s'ouvre sur http://localhost:5173. Ctrl + C arrête tout. Pour avoir aussi une élection de démonstration, prête en 3 minutes environ : `npm run votons demo`.

<details>
<summary>Démarrer étape par étape</summary>

<br/>

Copier `app/.env.example` vers `app/.env`. Copier `relayer/.env.example` vers `relayer/.env` et y mettre la clé d'un compte de test affichée par la première commande. Ensuite, un terminal par ligne, dans cet ordre :

```bash
npm run chaine
npm run chaine:deployer
npm run relayeur
npm run site
```

Pour remplir une élection d'exemple avec 20 inscrits et 19 votes : `npm run demo:preparer`.

</details>

### Les tests

| Commande | Ce qu'elle teste |
|:---|:---|
| `npm run site:test` | Le site |
| `npm run relayeur:test` | Le relayeur |
| `cd blockchain && npx hardhat test` | Les contrats |
| `npm run tests:complets` | Deux élections entières, avec de vraies preuves (4 minutes) |
| `npm run circuits:test` | Les circuits. Il faut [Circom 2.2.3](https://github.com/iden3/circom/releases/tag/v2.2.3) |

### Vérifier les clés de preuve

`npm run circuits:verifier` contrôle les clés de la [cérémonie](shared/zk/ceremonie.md). Il faut Circom et [ce fichier ptau](https://pse-trusted-setup-ppot.s3.eu-central-1.amazonaws.com/pot28_0080/ppot_0080_17.ptau), à ranger dans `circuits/build/`.

> Ne pas lancer `circuits:preparer` ni `circuits:contribuer` : ces commandes changent les clés, et les contrats déjà en ligne refuseraient tous les votes.

Avant de coder, lire les [règles de travail](CONTRIBUTING.md).

<details>
<summary><b>Documents du projet</b></summary>

<br/>

| Document | Contenu |
|:---|:---|
| [Document de cadrage](Docs/Document_de_cadrage.pdf) | Le projet expliqué, le cas d'usage, l'architecture, la répartition et le planning |
| [Rapport final](Docs/rapport/rapport_final.pdf) | Le projet complet : contexte, conception, cryptographie, tests, sécurité et limites |
| [PRD](Docs/PRD.md) | Ce que fait l'application, page par page |
| [Contrat d'interface](Docs/contrat_interface.md) | Ce que les parties s'échangent : entrées publiques des preuves, formules, fonctions du contrat |
| [Sujet](Docs/Project_proposal.md) | Le sujet du professeur |

</details>

---

## L'équipe

<div align="center">

**Karamo Sylla** · **Bachirou Konaté** · **Michel Sagesse Kolie**

<sub>Fondamentaux de la Blockchain · Projet final · Groupe 7 · décembre 2026</sub>

</div>

<img src="https://capsule-render.vercel.app/api?type=waving&color=16112A&height=100&section=footer" width="100%" alt="" />
