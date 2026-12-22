# PRD de Votons

Ce document décrit ce que l'application doit faire, page par page. Le reste est dans les autres documents :

| Pour savoir... | Voir |
|---|---|
| Ce que le professeur demande | [Project_proposal.md](Project_proposal.md) |
| Le but, les acteurs, les outils, les tâches et le planning | [Document_de_cadrage.pdf](Document_de_cadrage.pdf) |
| Les formules, les fonctions des contrats et les formats | [contrat_interface.md](contrat_interface.md) |
| Les dossiers, les branches et les règles de travail | [CONTRIBUTING.md](../CONTRIBUTING.md) |

## Sommaire

1. [Le produit](#1-le-produit)
2. [Le périmètre](#2-le-périmètre)
3. [Le parcours complet](#3-le-parcours-complet)
4. [Les pages](#4-les-pages)
5. [La qualité attendue](#5-la-qualité-attendue)
6. [L'hébergement](#6-lhébergement)
7. [Les priorités](#7-les-priorités)
8. [La démo](#8-la-démo)
9. [Les limites](#9-les-limites)

## 1. Le produit

Votons est une plateforme web pour organiser des élections sur Ethereum. Chacun vote une seule fois, personne ne sait qui a voté quoi, et tout le monde peut vérifier le résultat.

La plateforme est **réutilisable** : l'administrateur saisit le nom, les candidats et les dates de son élection. Rien de tout cela n'est écrit dans le code. Tétouan est seulement l'exemple de la démo.

## 2. Le périmètre

| Votons fait | Votons ne fait pas |
|---|---|
| Plusieurs élections, créées depuis le site | Scrutin de liste avec partage des sièges |
| Un seul choix par électeur, ou le vote blanc | Choix multiples ou classement des candidats |
| Vote définitif | Modification du vote |
| Inscription par un agent, carte en main | Inscription en ligne avec une caméra |
| Résultat total de l'élection | Résultats partiels pendant le vote |
| Site pour ordinateur | Application mobile |

## 3. Le parcours complet

### 3.1 Vue générale

```text
┌─────────────┐   ┌─────────────┐   ┌─────────────┐   ┌─────────────┐   ┌─────────────┐   ┌─────────────┐
│ 1. CRÉATION │──>│ 2. INSCRIP- │──>│ 3. VALIDA-  │──>│   4. VOTE   │──>│ 5. DÉPOUIL- │──>│ 6. RÉSULTAT │
│             │   │    TIONS    │   │    TION     │   │             │   │    LEMENT   │   │             │
├─────────────┤   ├─────────────┤   ├─────────────┤   ├─────────────┤   ├─────────────┤   ├─────────────┤
│ Admin       │   │ Électeurs   │   │ 2 respon-   │   │ Électeurs   │   │ 3 scruta-   │   │ Tout le     │
│ Scrutateurs │   │ Agent       │   │ sables      │   │             │   │ teurs       │   │ monde       │
└─────────────┘   └─────────────┘   └─────────────┘   └─────────────┘   └─────────────┘   └─────────────┘
      L'admin           L'admin          Passage           L'admin          Passage
      ouvre les         ferme les        automatique       ferme            automatique
      inscriptions      inscriptions                       le vote
```

On avance toujours dans ce sens. On ne revient jamais à une étape précédente.

### 3.2 Étape 1 : création de l'élection

```text
      ADMIN                        BLOCKCHAIN                     SCRUTATEURS
        │                              │                               │
        │  Nom, candidats, dates       │                               │
        │  et adresses des officiels   │                               │
        │─────────────────────────────>│                               │
        │                              │  Chacun crée sa clé et publie │
        │                              │  seulement la partie publique │
        │                              │<──────────────────────────────│
        │                              │                               │
        │  « Ouvrir les inscriptions » │                               │
        │─────────────────────────────>│                               │
```

Chaque scrutateur garde son fichier de clé jusqu'au dépouillement. Les trois clés publiques forment ensemble la clé qui chiffre les votes.

### 3.3 Étape 2 : inscription d'Awa

```text
      AWA                           AGENT                          BLOCKCHAIN
       │                              │                                │
       │  1. Son navigateur crée      │                                │
       │     un secret et un          │                                │
       │     code d'inscription       │                                │
       │                              │                                │
       │  2. Sa carte et son code     │                                │
       │─────────────────────────────>│                                │
       │                              │  3. Vérifie la carte           │
       │                              │                                │
       │                              │  4. Ajoute l'empreinte d'Awa   │
       │                              │───────────────────────────────>│
       │                              │                                │
       │  5. Vérifie que son empreinte est bien dans la liste          │
       │<──────────────────────────────────────────────────────────────│
```

Le **secret** reste dans le fichier d'Awa. Le **code d'inscription** est l'empreinte de ce secret : le donner à l'agent ne révèle rien.

### 3.4 Étape 3 : validation de la liste

```text
   ADMIN                    RESPONSABLES                       BLOCKCHAIN
     │                           │                                 │
     │  « Fermer les inscriptions » : la liste est figée           │
     │────────────────────────────────────────────────────────────>│
     │                           │                                 │
     │                           │  Voient la liste des inscrits   │
     │                           │<────────────────────────────────│
     │                           │                                 │
     │                           │  Responsable 1 valide   (1/2)   │
     │                           │────────────────────────────────>│
     │                           │  Responsable 2 valide   (2/2)   │
     │                           │────────────────────────────────>│
     │                           │                                 │
     │                           │            Le vote est ouvert   │
```

### 3.5 Étape 4 : vote d'Awa

```text
┌───────────────────────── NAVIGATEUR D'AWA ─────────────────────────┐
│                                                                    │
│   Fichier secret  ──┐                                              │
│   Numéro de CNIE  ──┼──>  Chiffre le vote  ──>  Crée la preuve     │
│   Choix : Salma T. ─┘                                              │
│                                                                    │
│   Le secret, la CNIE et le choix ne sortent jamais d'ici.          │
└─────────────────────────────────┬──────────────────────────────────┘
                                  │  Vote chiffré + preuve
                                  ▼
                     ┌─────────────────────────┐
                     │        RELAYEUR         │
                     │ Envoie le vote et paie  │
                     │ les frais               │
                     └────────────┬────────────┘
                                  │
                                  ▼
┌─────────────────────────────── CONTRAT ────────────────────────────┐
│                                                                    │
│   Vote ouvert ?  ──oui──>  Jamais voté ?  ──oui──>  Preuve juste ? │
│        │ non                    │ non                    │ non     │
│        ▼                        ▼                        ▼         │
│      REFUS                    REFUS                    REFUS       │
│                                                                    │
│   Si tout est oui : vote accepté et ajouté au total chiffré        │
└────────────────────────────────────────────────────────────────────┘
```

Awa n'a besoin ni de wallet ni d'ETH.

### 3.6 Étapes 5 et 6 : dépouillement et résultat

```text
   Votes chiffrés        Total chiffré           Scrutateurs            Résultat

     [ ??? ] ──┐                              ┌─> Part 1 + preuve ─┐
     [ ??? ] ──┼──────>   [ ????? ]   ────────┼─> Part 2 + preuve ─┼──>  Salma T.    9
     [ ??? ] ──┘                              └─> Part 3 + preuve ─┘     Yassine A.  6
                                                                         ...
     Jamais ouverts      Additionné par         Il faut les trois        Vérifié par
     un par un           le contrat                                      le contrat
```

1. L'admin clique sur « Fermer le vote ».
2. Chaque scrutateur charge son fichier de clé et envoie sa part.
3. L'application retrouve les totaux, le contrat les vérifie, puis le résultat est publié.

## 4. Les pages

### 4.1 Plan du site

```text
                              ┌──────────────────────┐
                              │       ACCUEIL        │
                              │ Liste des élections  │
                              └──────────┬───────────┘
                                         │  On choisit une élection
                                         ▼
                              ┌──────────────────────┐
                              │  PAGE DE L'ÉLECTION  │
                              │  Étape, dates, liens │
                              └──────────┬───────────┘
       ┌─────────────┬──────────────┬────┴────────┬─────────────┬─────────────┐
       ▼             ▼              ▼             ▼             ▼             ▼
  ┌─────────┐   ┌─────────┐   ┌───────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐
  │  ADMIN  │   │  AGENT  │   │RESPONSABLE│  │SCRUTATEUR│  │ ÉLECTEUR │  │ RÉSULTAT │
  └─────────┘   └─────────┘   └───────────┘  └──────────┘  └──────────┘  └──────────┘
  └─────────────────── avec MetaMask ───────────────────┘  └───── sans wallet ──────┘
```

**Deux espaces séparés.** Un électeur ne voit pas les pages des officiels. Un petit lien en bas de page mène d'un espace à l'autre. Cette séparation rend le site plus clair, mais ne protège rien : c'est le contrat qui contrôle les rôles.

| Espace | Adresse | Page |
|---|---|---|
| Électeurs | `/` | Accueil |
| Électeurs | `/elections/1` | Une élection |
| Électeurs | `/elections/1/electeur` | S'inscrire, vérifier, voter |
| Électeurs | `/elections/1/resultat` | Résultat, et vérifier le comptage |
| Électeurs | `/elections/1/verifier-un-recu` | Vérifier un reçu |
| Officiels | `/officiels` | Les élections du compte connecté, et ce qu'il doit y faire |
| Officiels | `/officiels/creer-une-election` | Créer une élection |
| Officiels | `/officiels/elections/1` | Une élection : choisir son rôle |
| Officiels | `/officiels/elections/1/administrateur` | Aussi `/agent`, `/responsable` et `/scrutateur` |

**Règles communes à toutes les pages :**

- L'étape actuelle de l'élection est toujours visible en haut.
- Un bouton qui n'est pas utilisable est grisé, avec la raison à côté.
- Si le compte MetaMask n'a pas le bon rôle, la page le dit et n'affiche aucune action.
- Pendant une transaction, on voit « En cours », puis « Confirmé » avec un lien vers Etherscan sur Sepolia.
- Les messages d'erreur sont ceux du [contrat d'interface, partie 6.7](contrat_interface.md#67-les-erreurs).

### 4.2 Accueil

**But :** voir les élections et en choisir une.

- Bouton « Voir les élections », qui déroule la liste : nom, étape, dates.
- Bouton « Créer une élection » dans l'espace des officiels seulement, avec MetaMask.
- Courte explication de Votons en trois phrases.

### 4.3 Administrateur

**But :** créer l'élection et la faire avancer.

**Formulaire de création :** nom, 2 à 9 candidats, début et fin du vote, adresses de l'agent, des 3 responsables et des scrutateurs. Le vote blanc est ajouté tout seul. Le bouton « Remplir depuis un fichier » remplit d'un coup les adresses des officiels.

```text
┌──────────────────────────────────────────────────────────────┐
│  Élection du maire de Tétouan                  Étape : VOTE  │
├──────────────────────────────────────────────────────────────┤
│  Clés des scrutateurs   3 / 3                                │
│  Inscrits               20                                   │
│  Validations            2 / 2                                │
│  Votes reçus            17                                   │
├──────────────────────────────────────────────────────────────┤
│  [ Ouvrir les inscriptions ]   fait                          │
│  [ Fermer les inscriptions ]   fait                          │
│  [     Fermer le vote      ]   disponible                    │
└──────────────────────────────────────────────────────────────┘
```

- « Fermer les inscriptions » et « Fermer le vote » demandent une confirmation, car on ne peut pas revenir en arrière.
- L'admin voit le nombre de votes, jamais les choix.

### 4.4 Agent

**But :** inscrire les électeurs.

- Numéro de CNIE à écrire, et code d'inscription à scanner avec la caméra (code QR) ou à charger depuis un fichier. Le fichier secret de l'électeur est refusé.
- Bouton « Inscrire ».
- « Une liste » : coller plusieurs électeurs ou charger un fichier texte, puis les inscrire avec une seule confirmation (20 au plus par envoi). Les lignes fausses sont signalées avec leur numéro.
- Nombre d'inscrits, et confirmation après chaque inscription.
- Le numéro de CNIE est effacé de l'écran après l'inscription. Il n'est jamais envoyé.

### 4.5 Responsable

**But :** valider la liste.

```text
┌──────────────────────────────────────────────────────────────┐
│  Responsable 1    Responsable 2    Responsable 3             │
│  ✓ A validé       En attente       En attente                │
│                                        [ Valider la liste ]  │
├──────────────────────────────────────────────────────────────┤
│  Les inscrits                                            20  │
│  N°    Électeur                                   Inscrit le │
│  1     8213...4471                       21 décembre à 18:03 │
│  2     1096...0385                       21 décembre à 18:03 │
│                 Précédent   1 à 10 sur 20   Suivant          │
└──────────────────────────────────────────────────────────────┘
```

La liste vient de la blockchain. Elle montre des empreintes, jamais des noms.

### 4.6 Scrutateur

**But :** créer sa clé, puis participer au dépouillement.

La page montre un **coffre à 3 serrures**, une par scrutateur. L'état des serrures est lu sur la blockchain.

| Étape | Ce que la page propose | Le coffre |
|---|---|---|
| Création | « Créer ma clé » : télécharge le fichier de clé et publie la clé publique | La serrure du scrutateur se ferme |
| Inscriptions, validation, vote | Rien à faire | Reste fermé |
| Dépouillement | « Charger ma clé », puis « Ouvrir ma serrure », qui envoie sa part | La clé tourne, la serrure devient verte |
| Après la dernière part | « Publier le résultat » | La porte s'ouvre sur les votes, puis sur le résultat |

- Au moment de créer la clé, un message prévient que perdre ce fichier bloque le résultat.

### 4.7 Électeur

**But :** s'inscrire, vérifier son inscription, puis voter.

**Pendant les inscriptions :**

- « Créer mon secret » : télécharge le fichier et affiche le code d'inscription, à copier ou à enregistrer en texte ou en code QR.
- « Vérifier mon inscription » : fichier secret et CNIE, puis réponse « Vous êtes inscrit » ou « Pas encore inscrit ».
- Un message prévient que perdre le fichier empêche de voter.

**Pendant le vote :**

```text
┌──────────────────────────────────────────────────────────────┐
│  Élection du maire de Tétouan                  Étape : VOTE  │
├──────────────────────────────────────────────────────────────┤
│  1. Mon fichier secret      [ Choisir le fichier ]   chargé  │
│  2. Mon numéro de CNIE      [ AB123456           ]           │
│                                                              │
│  3. Mon choix                                                │
│     ( ) Yassine A.                                           │
│     (o) Salma T.                                             │
│     ( ) Omar B.                                              │
│     ( ) Nadia K.                                             │
│     ( ) Vote blanc                                           │
│                                                              │
│                                    [ Voter définitivement ]  │
├──────────────────────────────────────────────────────────────┤
│  [fait] Vote chiffré                                         │
│  [....] Création de la preuve                                │
│  [    ] Envoi au relayeur                                    │
│  [    ] Vote accepté                                         │
└──────────────────────────────────────────────────────────────┘
```

- Une fenêtre de confirmation rappelle le choix avant l'envoi.
- À la fin, l'électeur reçoit le numéro de la transaction, qui prouve que son vote est enregistré sans dire pour qui.

### 4.8 Résultat

**But :** voir le résultat et pouvoir le vérifier.

```text
┌──────────────────────────────────────────────────────────────┐
│  Élection du maire de Tétouan              Étape : RÉSULTAT  │
├──────────────────────────────────────────────────────────────┤
│  Salma T.      █████████████████████████████     9    45 %   │
│  Yassine A.    ███████████████████               6    30 %   │
│  Omar B.       ██████                            2    10 %   │
│  Nadia K.      ██████                            2    10 %   │
│  Vote blanc    ███                               1     5 %   │
├──────────────────────────────────────────────────────────────┤
│  20 votes sur 20 inscrits                                    │
│  [ Vérifier le comptage ]        [ Voir sur Etherscan ]      │
└──────────────────────────────────────────────────────────────┘
```

- Avant la fin, la page montre seulement l'étape et le nombre de votes.
- « Vérifier le comptage » : le navigateur relit tous les votes chiffrés, vérifie leur nombre, refait l'addition, ouvre le total avec les parts des scrutateurs et le compare au résultat. Les 4 étapes s'affichent une par une.
- En cas d'égalité, la page l'indique et ne désigne pas de gagnant.

### 4.9 Vérifier un reçu

**But :** retrouver son vote sur la blockchain, sans dire pour qui.

- L'électeur colle le numéro de son reçu, ou clique sur « Vérifier ce reçu » juste après son vote.
- Si le vote existe : « Votre vote est bien compté », avec l'élection, la date et le numéro du bloc.
- Sinon, la page dit pourquoi : numéro incomplet, inconnu, qui n'est pas un vote, ou vote d'une autre élection avec le lien vers elle.

## 5. La qualité attendue

| Sujet | Attente |
|---|---|
| Langue | Français, avec des mots simples. Pas de « nullifier » ou de « Merkle » à l'écran |
| Appareil | Ordinateur, avec Chrome ou Edge |
| Attente | Chaque action longue montre son avancement |
| Temps de preuve | Objectif : moins de 30 secondes sur nos ordinateurs. À mesurer |
| Design | Sobre, avec une couleur par étape et les mêmes boutons partout |
| Accessibilité | Textes lisibles et contrastés, jamais une information donnée seulement par la couleur |

## 6. L'hébergement

```text
┌───────────────────┐    vote chiffré    ┌───────────────────┐   transaction   ┌───────────────────┐
│      VERCEL       │───────────────────>│      RENDER       │────────────────>│      SEPOLIA      │
│     Site web      │                    │     Relayeur      │                 │      Contrats     │
│  (dossier app/)   │                    │(dossier relayer/) │                 │                   │
└─────────┬─────────┘                    └───────────────────┘                 └─────────┬─────────┘
          │                             lectures gratuites                               │
          └<─────────────────────────────────────────────────────────────────────────────┘
```

- **La clé du wallet du relayeur** est enregistrée dans les variables d'environnement de Render, jamais sur GitHub.
- **Ce wallet** contient seulement de l'ETH de test.
- **Le relayeur accepte seulement** les demandes venant de notre site.
- **Sur l'offre gratuite de Render,** le serveur peut se mettre en veille. Il faut ouvrir l'adresse du relayeur quelques minutes avant la démo pour le réveiller.
- **Pour le développement,** tout tourne en local avec Hardhat, sans Vercel ni Render.

## 7. Les priorités

```text
┌────────────────────────┐     ┌────────────────────────┐     ┌────────────────────────┐
│ 1. INDISPENSABLE       │     │ 2. VERSION FINALE      │     │ 3. SI LE TEMPS LE      │
│                        │     │                        │     │    PERMET              │
│ Parcours complet avec  │────>│ 3 scrutateurs          │────>│ Vérifier le comptage   │
│ un seul scrutateur     │     │ Sepolia, Vercel,       │     │ Design plus soigné     │
│ Double vote refusé     │     │ Render                 │     │                        │
└────────────────────────┘     └────────────────────────┘     └────────────────────────┘
```

On ne passe au bloc suivant que si le précédent marche de bout en bout. Les dates et la répartition sont dans le [document de cadrage](Document_de_cadrage.pdf), parties 4.2 et 4.4.

## 8. La démo

Les candidats et les électeurs fictifs sont décrits dans le [document de cadrage](Document_de_cadrage.pdf), partie 2.6.

**Les comptes MetaMask :**

| Membre | Rôles |
|---|---|
| Bachirou | Admin, responsable 1, scrutateur 1 |
| Karamo | Agent, responsable 2, scrutateur 2 |
| Michel | Responsable 3, scrutateur 3 |

**Deux élections, pour ne pas faire attendre le jury :**

```text
┌──────────── ÉLECTION A : en direct ────────────┐
│ Créer > inscrire 2 électeurs > valider         │   Montre les étapes 1 à 3
└───────────────────────┬────────────────────────┘
                        ▼
┌──────────── ÉLECTION B : préparée ─────────────┐
│ 20 inscrits, 19 votes déjà enregistrés         │   Montre les étapes 4 à 6
│                                                │
│ 1. Awa vote pour Salma T.         accepté      │
│ 2. Awa essaie de revoter          REFUSÉ       │
│ 3. L'admin ferme le vote                       │
│ 4. Les 3 scrutateurs envoient leur part        │
│ 5. Le résultat est publié et vérifié           │
└────────────────────────────────────────────────┘
```

**Par sécurité,** on enregistre une vidéo de la démo complète avant la présentation, au cas où Sepolia ou Internet ne marcherait pas.

## 9. Les limites

À connaître pour le rapport et les questions du jury :

- **Liste :** deux responsables complices peuvent valider une liste avec de faux électeurs.
- **Doublons :** c'est l'agent qui évite d'inscrire deux fois la même personne. Le contrat ne peut pas le voir.
- **Clé perdue :** si un scrutateur perd sa clé, le résultat reste bloqué.
- **Entente :** si les 3 scrutateurs s'entendent, ils peuvent lire les votes chiffrés. Ils ne peuvent pas savoir à qui ils appartiennent.
- **Secret perdu :** un électeur qui perd son fichier après la fermeture des inscriptions ne peut plus voter.
- **Pression :** le système n'empêche pas quelqu'un de forcer un électeur à voter devant lui.
- **Relayeur :** il peut refuser ou retarder un vote, mais pas le modifier.
- **Fermeture :** l'admin peut fermer le vote plus tôt que prévu, mais tout le monde le voit sur la blockchain.
