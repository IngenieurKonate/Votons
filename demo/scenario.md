# Scénario de la démo : la commune de Tétouan

Deux élections, pour ne pas faire attendre le jury. **A** montre le début (étapes 1 à 3) en direct. **B** est préparée d'avance et montre la suite (étapes 4 à 6). Tous les noms et numéros de CNIE sont inventés.

| Membre | Comptes MetaMask |
|---|---|
| Bachirou | Admin, responsable 1, scrutateur 1 |
| Karamo | Agent, responsable 2, scrutateur 2 |
| Michel | Responsable 3, scrutateur 3 |

**Les adresses :** les électeurs sont sur `/`, les officiels sur `/officiels`. Pendant la démo, les liens « Espace électeurs » et « Espace officiels », en bas de page, font passer d'un espace à l'autre, sur la même élection.

**Remplir les officiels d'un coup :** sur « Créer une élection », le bouton « Remplir depuis un fichier » lit un fichier `.txt` avec une ligne par personne. Seulement des adresses publiques, jamais une clé privée.

```
Agent ; 0x...
Responsable ; 0x...
Responsable ; 0x...
Responsable ; 0x...
Scrutateur ; 0x...
Scrutateur ; 0x...
Scrutateur ; 0x...
```

## Préparer l'élection B

### En local, pour répéter

Dans trois terminaux : `npm run chaine`, puis `npm run relayeur`, puis `npm run site`. Dans un quatrième :

```
npm run chaine:deployer
npm run demo:preparer
```

Le script fait tout, en quelques minutes : élection, 3 clés, 20 inscrits, validation, 19 votes. Pour répéter avec les comptes MetaMask de l'équipe, copier `demo/.env.example` vers `demo/.env` et remplir `OFFICIELS`. Le script règle aussi les numéros de transaction, pour que MetaMask marche après un redémarrage de la blockchain locale.

### Sur Sepolia, au moins un jour avant

Remplir `demo/.env` : `RPC_URL` (Sepolia), `RELAYEUR` (Render) et `SITE` (Vercel). Le script n'a aucune clé privée, donc les officiels agissent sur le site :

1. **Admin** : créer l'élection avec les 4 candidats dans cet ordre : Yassine A., Salma T., Omar B., Nadia K. Le vote commence tout de suite et finit **après** la présentation.
2. **3 scrutateurs** : publier leur clé et **garder leur fichier**. Sans lui, pas de résultat.
3. **Admin** : ouvrir les inscriptions.
4. `npm run demo:preparer -- --election N` : crée `liste-pour-l-agent.txt`.
5. **Agent** : choisir « Une liste » sur sa page, charger ce fichier et confirmer une seule fois. Relancer la commande pour voir s'il en manque.
6. **Admin** : fermer les inscriptions. **2 responsables** : valider la liste.
7. Relancer la commande : elle envoie les 19 votes. Si elle s'arrête, la relancer, elle reprend où elle en était.

Les fichiers secrets sont dans `demo/fichiers/`, sur l'ordinateur qui a lancé le script. Ils ne vont pas sur GitHub : garder une copie, surtout de celui d'Awa.

## Juste avant de passer

- [ ] Ouvrir l'adresse du relayeur pour le réveiller : la page affiche `{"etat":"pret"}`
- [ ] Le wallet du relayeur et les comptes des officiels ont de l'ETH (un vote coûte au relayeur environ 1 million de gaz, et 2,6 millions pour le tout premier)
- [ ] Dans MetaMask, si les frais proposés sont trop hauts : frais avancés, base maximale 0,1 gwei et priorité 0,05 gwei
- [ ] Le fichier d'Awa est prêt sur l'ordinateur qui vote
- [ ] Chaque scrutateur a son fichier de clé
- [ ] La page de vote a déjà servi une fois sur cet ordinateur : la clé de 40 Mo est déjà téléchargée
- [ ] La vidéo de secours est ouverte

## Élection A : en direct

| | Qui | Action | À dire |
|---|---|---|---|
| 1 | Admin | Crée l'élection, les scrutateurs publient leur clé, l'admin ouvre les inscriptions | Personne ne détient seul la clé du résultat |
| 2 | Électeur | Awa crée son secret et copie son code | Le secret reste dans son navigateur |
| 3 | Agent | Inscrit Awa (`AB123456`) puis Bilal (`LX204517`), chacun avec son code | L'agent ne voit jamais le secret |
| 4 | Admin, responsables | Ferme les inscriptions, 2 responsables valident | À 2 sur 3, la liste est figée |

Le secret d'Awa pour A n'est pas celui de B : chaque élection a son propre fichier. Pour B, charger le fichier d'Awa et ne pas utiliser le bouton « Remplir avec Awa » (visible en local) : il ne connaît pas ce secret.

## Élection B : le vote et le résultat

**Avant le vote d'Awa :** 20 inscrits, 19 votes. Yassine et Salma sont à égalité, mais personne ne peut le voir.

| | Qui | Action | Ce qu'on voit |
|---|---|---|---|
| 1 | Awa | Charge son fichier, écrit `AB123456`, choisit **Salma T.** | Son reçu, et 20 votes. **Copier son numéro** |
| 2 | Awa | Essaie de voter encore une fois | **Refusé** : elle a déjà voté |
| 3 | Admin | Ferme le vote | Étape Dépouillement |
| 4 | 3 scrutateurs | Chacun charge sa clé et ouvre sa serrure. **Attendre la serrure verte** avant de changer de compte | À la 3e serrure, le coffre s'ouvre. À dire : personne ne peut l'ouvrir seul |
| 5 | Un scrutateur | Publie le résultat | Le contrat vérifie le calcul |
| 6 | Tout le monde | Page Résultat, « Vérifier le comptage » | L'animation du comptage, puis « 20 votes recomptés, même résultat » |
| 7 | Awa | « Vérifier un reçu », avec le numéro noté à l'étape 1 | Son vote est bien compté |

**Résultat attendu :**

| Yassine A. | Salma T. | Omar B. | Nadia K. | Vote blanc | Total |
|---|---|---|---|---|---|
| 6 | **7** | 3 | 3 | 1 | 20 |

La voix d'Awa a fait gagner Salma, et rien sur la blockchain ne dit pour qui Awa a voté.

## Si quelque chose bloque

- **Le vote échoue avec une erreur de réseau** : ouvrir l'adresse du relayeur, attendre qu'il réponde, puis recommencer.
- **Sepolia est lent** : expliquer l'étape pendant l'attente.
- **Internet ne marche pas** : passer à la vidéo, ou à la version locale.
