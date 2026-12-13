# Pages de l'application

## Onglet Managers du tournoi

Les cases « Referee manager », « Referee upgrade manager » et « Referee ranking manager » permettent d’attribuer séparément ou de cumuler la gestion des arbitres, des promotions et du classement. Chaque rôle sélectionné apparaît sur la carte du participant.

Dans la configuration d’un tournoi, la recherche par prénom, nom, nom court ou email réunit les comptes disponibles et les participants de ce tournoi. Un compte déjà participant apparaît une seule fois. Sélectionner un participant permet de lui attribuer des rôles sur sa fiche existante. « Create manager » sert à inscrire une personne sans compte avec son prénom, son nom et son email.

Chaque gestionnaire a une carte, avec un badge par rôle visible sous son email. À la création d’un participant, « Tournament manager » est coché par défaut et peut être décoché. Pour un participant existant, la fiche reprend ses rôles enregistrés. Son identité est modifiable s’il est sans compte.

Cocher « Tournament manager » conserve les autres rôles cochés. « Games manager » et « Result manager » restent enregistrés et sont masqués tant que Draw Designer est désactivé. Pour attribuer « Panel Chair », « Referee upgrade manager » ou « Referee ranking manager », le participant doit déjà être coach d’arbitres dans ce tournoi (`CoachReferee` ou `Coach`). Sinon, la case est désactivée et un avertissement explique le prérequis.

La corbeille ouvre une confirmation. Le bouton « Remove », de sévérité `danger`, retire tous les rôles de gestion. Le participant conserve ses autres rôles et ses affectations. Un gestionnaire de tournoi conserve son propre accès et le tournoi garde toujours au moins un gestionnaire.

## Vue generale

Le routage Angular est defini dans `frontend/src/app/app.routes.ts`.

Le layout commun contient :

- une barre de menu fixe en haut
- le titre principal de la page (`h1`) centré dans cette barre
- un menu utilisateur
- un menu contexte tournoi quand un tournoi courant est charge

Le style « Tableau de compétition » est défini dans `frontend/src/styles.css`. Le bandeau affiche le titre de la route en capitales blanches sur fond marine, avec un filet orange. Sur la page d’accueil d’un tournoi, le bandeau affiche « Tournament home » pendant le chargement, puis le nom du tournoi dès que le résumé public est disponible. La police Barlow Condensed Bold est servie par l’application.

Les pages Home, Tournament home, Draw Designer et Manage scores utilisent `app-section-title` pour leurs titres de section, en capitales marine sur fond turquoise pâle. La classe `app-section-bar` prolonge le fond derrière un bouton adjacent, comme « Add step ». Les titres de panneau, comme « Actions » et « Step 1 », utilisent `app-panel-title` et un court soulignement orange. Sur Tournament home, le lieu et la ville figurent au-dessus des indicateurs lorsqu’ils sont renseignés. Les dates et horaires des journées figurent dans « Daily schedule ».

Dans chaque étape de Draw View, « Teams » et les noms de groupe sont des titres de section (`h3`, `app-section-title`). À l’intérieur d’un groupe, « Structure », « Points », « Wins information » et « Games » utilisent le niveau inférieur (`h4`, `app-panel-title`).

Le contenu des pages normales et leur bandeau superieur (fond, icone du menu et titre) sont centres dans une zone responsive de 1200 px maximum. Les pages `/tournament/:tournamentId/draw-planning`, `/tournament/:tournamentId/referee-planning` et `/tournament/:tournamentId/allocation/:tournamentAllocationId/fragment/:fragmentAllocationId` sont larges : leur contenu et leur bandeau peuvent utiliser toute la largeur disponible. Les autres routes, y compris `/tournament/:tournamentId/game` et `/tournament/:tournamentId/allocation`, sont normales. Les tables conservent leur defilement interne.

Dans le menu du site, la rubrique `Referee` présente les entrées autorisées par les rôles et les modules du tournoi. À l’ouverture du menu, `Allocations`, `Planning`, `Upgrades` et `Ranking` sont grisées et inactives tant que le tournoi ne compte aucun arbitre inscrit. Un joueur-arbitre compte comme un arbitre. Les entrées de gestion `Referees` et `Coaches` restent accessibles aux utilisateurs habilités.

Certaines pages sont protegees par `AuthGuard` :

- creation de tournoi
- edition de tournoi
- gestion des arbitres
- gestion des coaches d'arbitres
- edition des matchs
- gestion des allocations
- edition d'un fragment d'allocation
- gestion des upgrades d'arbitres

## `/tournament/:tournamentId/referee-upgrade`

Composant : `TournamentRefereeUpgradeComponent`

Dans `Panel Vote`, la carte de chaque arbitre affiche `Need to See` pour les décisions `Voting`, `Possible` et `DNS`, `Need to talk` pour `Not yet`, et aucun sélecteur de suivi pour `Yes`. Sous la décision du panel, les coachs sont regroupés par vote et triés par nom court dans chaque groupe. Le groupe `Voting` inclut les coachs qui doivent encore se prononcer. Les commentaires suivent les groupes.

Dans l’onglet `Coach vote`, la carte multiligne présente le badge, la catégorie et le genre à gauche de la première ligne, puis le nom et le prénom à droite. Le vote occupe la deuxième ligne et le commentaire la troisième. Sur grand écran, ces informations s’alignent sur une seule rangée. La hauteur du commentaire s’adapte automatiquement au texte.

Dans l’onglet `Upgraded`, chaque arbitre ayant reçu un vote `Yes` du panel apparaît sur une carte qui occupe toute la largeur de l’onglet, sur mobile comme sur ordinateur. La carte affiche d’abord son badge actuel avec son système, puis sa catégorie, son nom et son prénom.

Dans `To See`, les boutons radio permettent de choisir le regroupement. Par défaut, `By coach` affiche une carte par coach avec la liste à puces des arbitres qu’il doit voir et un filtre par coach. `By referee` affiche une carte par arbitre avec la liste à puces des coachs qui doivent le voir. Dans ce mode, on peut combiner le badge, la catégorie et la recherche par mots sur le nom et le prénom, comme dans `Coach vote`. Dans les deux vues, l’arbitre est présenté dans l’ordre badge, catégorie, nom, prénom.

Dans `To talk`, chaque arbitre à qui un coach doit parler a sa propre carte. Le titre en gras présente le badge, la catégorie, le nom et le prénom de l’arbitre. Le nom court du coach chargé de l’entretien figure en haut à droite. En dessous, une liste à puces présente les commentaires des coachs avec le nom de leur auteur. Le filtre par coach permet de retrouver ses entretiens.

Si aucun coach n’a laissé de commentaire sur l’arbitre, un rappel rouge indique le nom du coach chargé de l’entretien. Cocher `Missing comments only` affiche uniquement les cartes concernées, en tenant compte du filtre par coach.

Cette page est accessible aux referee coaches du tournoi depuis l'entree de menu `Referee upgrade`. Elle fournit les onglets `Coach vote`, `Panel Vote`, `Upgraded`, `To See` et `To talk`. Les votes coach sont visibles par les referee coaches ; le vote panel est modifiable par les membres du panel, c'est-a-dire tous les attendees `isRefereeCoach` du tournoi.

Lorsque aucun arbitre ne cherche un upgrade, les onglets sont masques et la page affiche `No referee is currently seeking an upgrade.`.

Au chargement, la page utilise la liste courante des attendees arbitres dont la demande d'upgrade est active. Les votes coach et panel conserves pour un arbitre qui ne demande plus d'upgrade sont ignores dans tous les onglets, y compris les suivis `To See` et `To talk`, sans suppression des documents Firestore.

## Liste des routes

## `/home`

Composant : `HomeComponent`

Etat actuel :

- affiche le logo de l'application centre horizontalement, avec une hauteur de 300 px
- describes the main tournament, game, field, referee, coach and assignment management features
- invites the user to log in via a link to `/user/login`
- lists public tournaments whose start date falls in the previous, current or next calendar month, with links to their tournament home pages
- utilise la même carte cliquable que la liste des tournois (`/tournament`), sur une seule colonne centrée. Chaque carte affiche le nom du tournoi, le lieu (région, pays, ville selon les données disponibles), la date ou la plage de dates et le nombre de jours. Les divisions et la description apparaissent lorsqu’elles sont renseignées. Les actions de gestion restent sur la liste des tournois.
- retrieves only the matching date range from Firestore instead of loading the full tournament collection
- sert de point d'entree et de redirection implicite

## `/user/login`

Composant : `UserLoginComponent`

Le bandeau du site affiche le titre « Login ». La carte de connexion commence directement par le champ « Email ».
Sous 600 px de largeur, les libellés passent au-dessus des champs « Email » et « Password ». Les deux champs occupent la largeur disponible avec une marge de 12 px de chaque côté.

Fonction :

- formulaire de connexion email / mot de passe
- connexion avec Google via une popup Firebase
- option "remember me" pour la connexion email / mot de passe
- auto-login base sur la session Firebase persistée dans le navigateur

Comportements notables :

- appelle `UserService.login()`
- appelle `UserService.loginWithGoogle()` pour la connexion Google
- lance également la restauration de session au démarrage de l’application via `provideAppInitializer()`
- attend la restauration asynchrone de la session Firebase avant de charger la fiche `Person`
- ne stocke plus de mot de passe dans le stockage local ; les anciens identifiants locaux sont supprimés lors de la reconnexion
- redirige vers `/home` en cas de succes
- affiche un spinner et desactive le bouton Login pendant la connexion email / mot de passe afin d'eviter les appels multiples
- crée automatiquement une fiche `Person` si l’adresse Google n’existe pas encore
- affiche un message générique en cas d’échec de la connexion Google
- le lien "Forgotten password" est un placeholder
- account creation links to `/user/create`

## `/user/create`

Component: `UserCreateComponent`, implemented in `frontend/src/page/user-create/user-create.page.ts`. Registration offers separate Google and email/password modes using vertically stacked radio buttons. The single action button is labelled `Register with google` or `Register`. Email/password registration displays first name, last name, email, and password, then creates the Authentication identity and sends a verification email; no Person or connected application user is created before verification. After the email/password submission, the user is redirected to `/user/account-validation-required`, which explains the required email validation and provides a button to `/user/login`. Google mode hides the first name, last name, and email fields; its button retrieves those values from the Google account without allowing edits, then creates the Person using the country, gender, and short name entered in the form. The country is initially suggested from the browser language region when it matches a configured country, and remains editable. Both modes default gender to Male and do not request a photo. A pending profile draft is stored in sessionStorage by UID without passwords; verified login also resumes registration/linking.

The verified account calls `createPerson`, which validates ownership, enforces normalized email uniqueness, and links all matching attendees across tournaments. A partial failure does not delete the new Authentication account; retry reuses its Person and resumes linking. Google login and restored sessions use the same verified identity checks.

## `/user/:id`

Component: `UserProfilePage`, available through My Account and guarded by authentication. Displays the immutable email and editable first name, last name, short name, and phone. Saves require the account owner or a platform administrator; ownership/email cannot be changed. Account deletion requires an explicit checkbox and calls the server workflow. The account is deleted while all attendees and tournament/email indexes remain unchanged. Success returns to the public home page. If deletion fails after removing the Authentication account, a platform administrator may need to finish the cleanup.

## `/tournament`

Composant : `TournamentListComponent`

Fonction :

- chaque tournoi occupe une carte centrée de 600 px de large au maximum, avec une marge de 5 px à gauche et à droite. Les cartes sont espacées et affichées sur une seule colonne. Le nom du tournoi sert de titre et de lien vers son accueil.
- la carte affiche la région, le pays et, si elle est renseignée, la ville, séparés par « / ». Une seule date apparaît pour un tournoi d’un jour et « début → fin » pour un tournoi de plusieurs jours, avec le nombre de jours entre parenthèses. Les divisions sont indiquées par leurs noms courts, suivies de la description si elle est renseignée.
- la barre de filtrage regroupe la recherche par nom et les sélecteurs de région, de pays, de durée et de période. Les sélecteurs « Region » et « Country » permettent de choisir une région et un pays et de combiner les deux critères. Le bouton « Clear » réinitialise tous les filtres.
- sous 600 px, la recherche par nom, la loupe et le bouton de filtrage occupent la première ligne. Les deux lignes suivantes, masquées par défaut, regroupent « Region » et « Country », puis « Duration » et « When ». Le bouton de filtrage les replie ou les déplie en conservant les critères actifs. « Clear » apparaît à gauche uniquement lorsque ces deux lignes sont dépliées. « New Tournament » reste à droite de la dernière ligne.
- selection d'un tournoi courant
- création d’un tournoi via le bouton « New Tournament »
- les icônes de modification et de suppression figurent en haut à droite des cartes des tournois pour lesquels l’utilisateur connecté porte le rôle `TournamentManager`.
- le tri par date de début est décroissant pour « Past » et « Current », croissant pour « All » et « Next ». La pagination s’applique après le tri, à partir de 21 résultats, à raison de 20 cartes par page.

Comportements notables :

- charge tous les tournois depuis Firestore
- le filtre « When » s’applique en mémoire dans le navigateur, selon le même fuseau local que les dates affichées sur les cartes. « Past » regroupe les tournois terminés avant aujourd’hui, « Current » ceux dont les dates de début et de fin encadrent aujourd’hui (bornes incluses), et « Next » ceux qui commencent après aujourd’hui. « All » retire le critère de période et conserve les autres filtres.
- sauvegarde les filtres dans `localStorage`
- cliquer sur une carte sélectionne le tournoi et ouvre son accueil
- un tournoi nouvellement cree ou modifie devient automatiquement le tournoi courant apres une sauvegarde reussie
- la suppression d'un tournoi supprime aussi, par requete `tournamentId`, ses attendees, matchs, affectations, allocations d'arbitrage, statistiques, votes d'upgrade, classements individuels et de panel (`coach-referees-ranking`, `tournament-referee-ranking`) et snapshots `fit-data`
- une barre de progression modale reste affichee jusqu'a la fin de la suppression

## `/tournament/create`

Composant : `TournamentEditComponent`

Protection :

- `AuthGuard`

Fonction :

- creation d'un nouveau tournoi
- initialise un tournoi par defaut avec terrains, jours, slots et divisions de test

Sections de la page :

- informations generales
- terrains
- jours / parties de journee / slots
- divisions et equipes

## `/tournament/:tournamentId/home`

Composant : `TournamentHomeComponent`

Fonction :

- charge le tournoi depuis l'URL
- le memorise comme tournoi courant dans `TournamentService`
- affiche la synthèse du tournoi et le programme quotidien
- indique après les horaires de chaque jour le nombre de créneaux marqués `playingSlot === true`, par exemple `09:00 – 17:00 (5 time slots)`

## `/tournament/:tournamentId/edit`

Composant : `TournamentEditComponent`

Protection :

- `AuthGuard`

Fonction :

- edition de la configuration d'un tournoi existant

Comportements notables :

- sauvegarde quasi immediate sur Firestore
- validations minimales avant sauvegarde
- mise a jour de `countryId` et `regionId` a partir du pays choisi
- les sections d'edition sont organisees en onglets PrimeNG
- l'onglet actif est conserve dans le parametre d'URL `tab` (`general`, `fields`, `days` ou `divisions`)
- les cellules de nom et de nom court des equipes gardent une reference stable vers l'equipe pendant la saisie, pour eviter de relancer l'edition PrimeNG a chaque caractere
- le collage sur une equipe existante ne genere aucun identifiant ; l'ajout d'equipes accepte aussi les identifiants de division non numeriques et evite les collisions avec les equipes du tournoi

## `/tournament/:tournamentId/referee`

Composant : `TournamentRefereeComponent`

Le menu **Referee → Referees** donne accès à la liste, même vide. Le rôle `RefereeManager` ou `RefereeCoachLeader` suffit pour ajouter, modifier et retirer les arbitres du tournoi dans lequel ce rôle est attribué. Ces droits couvrent les arbitres à temps plein et les joueurs-arbitres. La page charge le tournoi indiqué dans l’URL. Retirer un arbitre qui est aussi joueur ou coach conserve sa participation à ces titres.

Protection :

- `AuthGuard`

Fonction :

- gestion des arbitres du tournoi
- distinction entre arbitres temps plein et player referees

Fonctionnalites principales :

- ajout d'un arbitre temps plein
- ajout d'un player referee
- ajout d'un player referee pour chaque equipe
- edition inline du nom, short name, niveau, upgrade, categorie, genre (select Male/Female)
- liaison d'un player referee a une equipe
- ouverture d'une popup detail d'edition
- edition des disponibilites par jour, `PartDay` et timeslot dans l'onglet `Unavailability`
- suppression individuelle
- suppression de tous les arbitres après confirmation
- capture du collage clavier au niveau du tableau lorsqu'aucun editeur de cellule n'est ouvert (traitement metier a implementer)
- le tableau utilise son propre defilement vertical ; sa ligne de titre reste visible pendant le defilement, sans ajouter un second defilement vertical a la page
- le conteneur fixe du tableau reste centre dans la largeur maximale de 1200 px des pages normales

Comportements notables :

- l’activation du mode `allowPlayerReferees` et sa désactivation sont réservées aux gestionnaires du tournoi et aux administrateurs de la plateforme
- si ce mode est coupe, propose de supprimer les player referees existants
- les modifications de disponibilite sont sauvegardees a la fermeture de la popup

## `/tournament/:tournamentId/coach`

Composant : `TournamentRefereeCoachComponent`

Le menu **Referee → Coaches** permet à un participant dont le seul rôle est `RefereeCoachLeader` d’ajouter, de modifier et de retirer les coaches du tournoi indiqué dans l’URL. Le chargement initialise les valeurs d’affichage en mémoire. Le retrait conserve les autres participations, y compris celles de joueur et d’arbitre dans un rôle combiné.

Les modifications inline du prénom, du nom et du nom court sont enregistrées après 500 ms sans
nouvelle frappe, avec un délai indépendant par coach. Quitter le champ ou la page déclenche
immédiatement la sauvegarde en attente. Ce choix de debounce a été validé pour éviter un appel
serveur à chaque lettre. Les sauvegardes utilisent une copie des données pour qu'une réponse
tardive ne remplace pas une saisie plus récente. Le niveau et la fenêtre d'édition conservent
leur sauvegarde immédiate ; supprimer un coach annule sa sauvegarde différée en attente.

La création transmet le rôle `Coach` : le serveur déduit `isRefereeCoach` des rôles,
et ce rôle est nécessaire pour retrouver le coach au rechargement. Une modification d'un
ancien coach sans rôle de coaching ajoute `Coach` en conservant ses autres rôles ; les rôles
combinés de coaching existants sont préservés.

Protection :

- `AuthGuard`

Fonction :

- gestion des coaches d'arbitres du tournoi

Fonctionnalites principales :

- ajout
- edition inline de l'identite et du niveau
- gestion des couleurs d'affichage
- popup detail d'edition
- suppression

## `/tournament/:tournamentId/game`

Composant : `TournamentGamesComponent`

Protection :

- `AuthGuard`

Fonction :

- edition du programme des matchs jour par jour

Fonctionnalites principales :

- choix du jour
- affichage par partie de journee
- table des matchs par slot et terrain
- colonne `Result Required?` apres le type de match : `Yes` pour vrai, `No` pour faux, tiret si non renseigne
- edition inline du slot, terrain, division, libelle, equipe A, equipe B
- ajout et suppression d'un match

Comportements notables :

- l'ajout utilise le premier couple slot / terrain libre ; aucun match n'est ajoute si la partie est pleine
- les changements de slot ou terrain refusent un couple deja occupe
- `Ctrl+V` directement sur la page importe les lignes de tableur separees par des tabulations pour la journee selectionnee, sans zone ni bouton de collage
- des le debut du collage, un spinner dans une modale non fermable bloque les interactions et le defilement jusqu'au bilan, y compris en cas d'erreur
- une popup affiche le nombre de matchs effectivement ajoutes, le nombre de matchs mis a jour et les lignes ignorees avec leur numero et leur motif ; le collage simple dans un editeur de texte conserve son comportement habituel
- ordre fixe : `Slot`, `Field`, `Division`, `Game type`, `Result Required?`, `Team 1`, `Team 2` ; la cinquieme colonne renseigne `Game.resultRequired` (booleen optionnel) : `Yes/No`, `Oui/Non`, `true/false` ou `1/0`, sans distinction de casse ; vide ou absente, elle laisse le champ non renseigne ; toute autre valeur est signalee comme invalide dans le bilan
- 2 a 7 colonnes sont acceptees, avec colonnes finales facultatives et cellules vides conservees ; slot et terrain sont obligatoires ; division obligatoire sauf si le tournoi n'en a qu'une
- slot : heure au format strict `HH:MM`, recherche parmi les creneaux de jeu de toutes les parties de la journee selectionnee ; les heures inconnues ou ambigues et les terrains indisponibles dans la partie correspondante sont refuses ; terrain : identifiant ou nom ; division et equipes : identifiant, nom ou nom court (sans distinction de casse, correspondance unique)
- une ligne d'en-tete `Slot` / `Field` est acceptee ; les lignes vides sont ignorees ; equipes et type absents restent vides
- toutes les lignes sont validees avant la premiere sauvegarde : references inconnues, ambigues ou indisponibles et doublons slot / terrain dans le collage ou plusieurs matchs existants pour le meme couple refusent tout le collage avec les numeros de ligne
- au collage, un match existant pour le meme tournoi / jour / slot / terrain est mis a jour en conservant exactement son `id` (`gameId`) ; aucun nouveau match n'est cree pour ce couple
- les champs importes remplacent les anciennes valeurs (y compris les cellules vides) ; les autres donnees du match, dont les references de planning, les scores et la reference FIT, sont conservees ; les allocations liees au `gameId` restent rattachees
- la verification relit les matchs sauvegardes avant ajout, deplacement ou collage ; elle ne constitue pas un verrou serveur entre utilisateurs simultanes
- une erreur de sauvegarde peut laisser une partie des matchs importes ; la page recharge les matchs et affiche un message explicite
- l'ordre d'affichage suit le debut du slot puis l'ordre du terrain

## `/tournament/:tournamentId/allocation`

Composant : `TournamentRefereesAllocationsComponent`

Protection :

- `AuthGuard`

Fonction :

- administration des scenarios d'allocation d'arbitres du tournoi

Fonctionnalites principales :

- creation d'une allocation tournoi
- duplication / suppression d'une allocation tournoi
- selection de l'allocation courante
- creation de fragments par jour ou part de journee
- choix du fragment actif dans chaque colonne
- duplication / suppression d'un fragment
- publication / depubication d'un fragment visible
- navigation vers l'editeur detail d'un fragment

Le tableau croise :

- les jours / parties de journee
- les allocations tournoi disponibles
- les fragments selectionnes pour chaque case

## `/tournament/:tournamentId/allocation/:tournamentAllocationId/fragment/:fragmentAllocationId`

Composant : `TournamentRefereesAllocationComponent`

Protection :

- `AuthGuard`

Fonction :

- edition fine d'un fragment d'allocation
- visualisation de la grille jour / slot / terrain
- affectation des arbitres et coachs sur les matchs

Fonctionnalites principales :

- chargement du fragment et de l'allocation tournoi parente
- affichage des matchs sur la grille du jour ou de la partie de journee
- affichage uniquement des colonnes de terrains contenant au moins un match dans la partie affichee
- affichage des arbitres et coaches d'arbitres disponibles
- une icône d'information remplace le résumé chiffré de la grille ; son survol ou sa mise au focus affiche le nombre de matchs, d'arbitres et de coaches d'arbitres
- surbrillance de plusieurs arbitres
- checkbox « Referee coach » pour afficher ou masquer les coaches dans la grille, avec mémorisation de la préférence par utilisateur
- edition du nom du fragment
- navigation entre fragments d'un meme tournoi
- une icône `home`, alignée sur la largeur de la colonne des créneaux et située à gauche du sélecteur de jour, permet de revenir à la liste des allocations du tournoi
- une icône `Reset` située après la checkbox `Referee coach` demande confirmation avant de supprimer toutes les affectations d'arbitres et de coaches du fragment courant ; la grille est rechargée après la fin effective de la suppression

Comportements notables :

- support clavier avance via `SelectionService`
- raccourcis de navigation dans la grille
- copy / cut / paste des allocations
- lors du collage d'un arbitre, un doublon sur le même match est refusé ; les affectations acceptées déclenchent ensuite le contrôle standard des contraintes d'allocation et affichent les erreurs détectées
- une erreur est affichée lorsqu'un arbitre est affecté à deux matchs consécutifs sur des terrains différents
- suppression clavier d'une affectation
- le selecteur de jour permet d'ouvrir l'allocation existante ou de demander la creation d'une allocation manquante
- la confirmation cree une allocation `Full day` et ouvre son edition
- les liens `Full` et `Part` du jour selectionne ne sont affiches que lorsque ce jour comporte plusieurs parties
- lors du basculement de jour, une modale non fermable avec spinner bloque la saisie jusqu'a la fin du chargement
- le champ de nom est masque lorsqu'un seul fragment existe pour la periode affichee et apparait uniquement lorsqu'il existe plusieurs fragments concurrents
- le tableau des allocations se defile horizontalement et verticalement dans son conteneur ; la colonne des slots reste visible pendant le defilement horizontal et la ligne des noms de terrains reste visible pendant le defilement vertical

## `/tournament/:tournamentId/referee-planning`

Composant : `RefereePlanningComponent`

Fonction :

- affichage en lecture seule du planning des arbitres et coaches pour les fragments d'allocation visibles de l'allocation tournoi courante
- selection d'un scope `Day` ou `PartDay`
- onglets `Referees Planning`, `Referees List`, `Coaches` et `Water Carrier` (ce dernier est activé par `ONLINE_WATER_CARRIER` ou `PRINTED_WATER_CARRIER`)
- filtres de recherche, niveau, categorie, genre, player referee et upgrade dans la liste des arbitres
- export PDF via la boite d'impression du navigateur et export Excel du contenu affiche dans chaque onglet

L'onglet `Referees Planning` est sélectionné par défaut pour les utilisateurs connectés ou lorsque Water Carrier n'est pas activé. Pour un visiteur non connecté avec Water Carrier activé, `Water Carrier` reste l'onglet initial afin d'utiliser son API publique sans lecture directe des collections Firestore protégées. Cette API vérifie la visibilité du fragment et son appartenance au `TournamentRefereeAllocation` ayant `current === true`. Les autres onglets conservent leur chargement Firestore authentifié ; `Coaches` est réservé aux coaches du tournoi. Sans allocation courante ou fragment visible, le message d'absence d'allocation est affiché, sans repli sur une autre allocation.

Avec `ONLINE_WATER_CARRIER`, chacun peut lire la grille. Un attendee authentifié, lié à un compte et possédant le rôle `Referee` peut ajouter ou retirer sa propre affectation. La grille montre les arbitres et Water Carriers, sans coaches, et distingue les affectations personnelles. Les conflits et indisponibilités sont bloqués dans l'interface à partir des données chargées ; ce contrôle ne garantit pas l'absence de conflits entre sessions simultanées. Le bouton `Refresh` recharge les données, ainsi que chaque modification personnelle réussie. Aucun rafraîchissement périodique n'est effectué.

Avec `PRINTED_WATER_CARRIER`, les Tournament Managers et coaches peuvent télécharger un PDF A4 paysage généré dans le navigateur. La pagination conserve quatre lignes d'écriture par match ; les autres exports Planning continuent d'utiliser la boîte d'impression du navigateur. En cas d'échec du rechargement après une écriture réussie, le message précise que l'affectation reste enregistrée et propose `Retry`.

Sources : `frontend/src/page/referee-planning/`, `frontend/src/component/water-carrier/` et `doc/changes/water-carrier.md`.

Un lien direct résout le tournoi indiqué dans l'URL via son document public ; aucune sélection préalable dans le navigateur n'est nécessaire.

The `Water carriers stats` tab is available to participating referees and referee coaches when `ONLINE_WATER_CARRIER` is active. It uses the selected planning period, the `Referees List` filters, and the same loading conventions. It displays allocation-statistics referee match counts, Water Carrier match counts matched by `attendeeId` and `fragmentRefereeAllocationId`, and the calculated ratio; an undefined ratio is shown as `—`. `Refresh` reloads the data.

## Pages indirectement presentes dans l'UX

Certaines entrees de menu existent sans page pleinement implemente dans ce depot :

- "My Account" opens the implemented `/user/:id` profile and account-deletion page
- la home application et la home tournoi sont encore tres peu remplies

## Resume

L'application se structure autour de 4 familles de pages :

1. authentification : login, creation utilisateur
2. administration tournoi : liste, creation, edition, home
3. exploitation competition : matchs
4. arbitrage : arbitres, coaches d'arbitres, allocations globales, allocation detaillee

## Referee ranking — étapes 1 à 5

L'onglet actif est conservé dans le paramètre URL `tab` (`referees`, `coaches`, `me` ou `panel`). Un lien direct ou un rafraîchissement restaure l’onglet demandé s’il est accessible. Si l’onglet est absent, inconnu ou réservé, la page affiche le premier onglet autorisé. Les changements d'onglet conservent les autres paramètres URL et sont suivis par la navigation précédent/suivant du navigateur.

La route `/tournament/:tournamentId/basic-ranking` propose la sélection et la création de rankings nommés, leurs transitions de statut et les quatre onglets `Referees`, `Coaches`, `Coach Ranking` et `Panel`. Les quatre onglets sont opérationnels, avec calcul, export Excel et suppression confirmée du classement complet. La valeur URL `tab=me` reste compatible et ouvre Coach Ranking.

Le menu et l'ouverture directe exigent un coach arbitre du tournoi et le module `RANKING`. Parmi ces coaches, seuls les attendees ayant au moins un des rôles `TournamentManager`, `RefereeCoachLeader` ou `RefereeRankManager` voient les onglets **Referees** et **Coaches** et les boutons **+**, **Compute**, **Export** et **Delete**. Leur onglet par défaut est **Referees**. Les autres coaches disposent de **Coach Ranking** (par défaut) et de **Panel**. Les deux listes d'attendees et les rankings sont chargés par requêtes groupées au niveau de la page. Les classements individuels sont chargés ensemble à la sélection d'un ranking. Avant CLOSED, les références invalides détectées déclenchent une réparation atomique ; son échec affiche Retry et bloque les modifications jusqu'à résolution.

La création demande un nom non vide, initialise CONFIGURE, N=15, majorité=1, sélections vides et résultat NOT_COMPUTED. Les transitions suivent CONFIGURE → INDIVIDUAL_RANKING → PANEL_RANKING, avec retour possible vers INDIVIDUAL_RANKING. CLOSED exige un résultat CURRENT calculé et sauvegardé, même vide. Un résultat jamais calculé ou STALE empêche la fermeture.

Dans Referees, le nom et N sont enregistrés à la sortie du champ, avec leurs labels à gauche des inputs. N doit être un entier positif sûr, sans limite liée au nombre d'arbitres sélectionnés. Le PickList présente les arbitres à temps plein disponibles à gauche et les sélectionnés à droite ; le titre `x Selected referees` intègre leur nombre sans répéter la cible N. Les filtres Level, Category, Upgrade et Gender sont regroupés au-dessus et à l'extérieur du PickList, dans une ligne compacte avec padding réduit. Ils filtrent uniquement la gauche, en mémoire. Upgrade distingue ceux qui demandent un niveau supérieur (badge demandé > 0) des autres.

Les filtres sont à gauche et le formulaire Name / Ranked referees tout à droite sur une même ligne compacte, avec retour à la ligne si la fenêtre est trop étroite. Le label Ranked referees désigne la cible N.

Les titres des deux listes sont centrés. Chaque arbitre utilise le format de l'onglet Coach Ranking, par exemple `L2S* Jean DUPONT` : niveau, catégorie (O omise), étoile si un upgrade est demandé, prénom et nom en majuscules.

Le titre présent dans le bandeau du site n'est pas répété dans le contenu de la page Ranking. Dans la barre d'actions, la sélection et la création restent à gauche. Le message Saving ranking apparaît sur cette même ligne, après Create new Ranking, dans un emplacement réservé même lorsqu'il est vide afin d'éviter tout décalage à la sauvegarde ; un stepper PrimeNG de 200 px maximum est placé tout à droite. Il affiche uniquement pi-cog (Configure), pi-user (Individual vote), pi-users (Panel vote) et pi-lock (Closed), avec le nom en infobulle au survol et au focus. Le clic enregistre une transition autorisée ; le statut actif change après sauvegarde réussie. Les règles de transition et les blocages existants restent inchangés. Quand Referees est actif, la page remplit la fenêtre sous la barre de navigation de 48 px. Le PickList occupe toute la hauteur restante sous les contrôles et les filtres ; les deux listes défilent intérieurement, sans défilement de la page.

Les ajouts sont enregistrés immédiatement. Les retraits ne demandent aucune confirmation en CONFIGURE et en demandent une dans les deux phases suivantes. Le serveur retire les références de tous les classements, y compris verrouillés et hors panel, sans modifier leurs verrous. La sélection affichée ne change qu'après succès ; un échec conserve les données précédentes. Une modification de sélection rend STALE un résultat déjà calculé ; le nom et N ne changent pas sa fraîcheur. En CLOSED, les paramètres sont en lecture seule et les arbitres manquants affichent `Deleted referee` sans réparation.

Firestore autorise temporairement la lecture des deux collections à tout utilisateur authentifié. Les écritures de création, de configuration des arbitres et des coaches et de calcul du panel exigent aussi l’un des trois rôles de gestion du classement ; les retraits directs d'arbitres sont refusés et passent par les deux nouvelles callables. Dans INDIVIDUAL_RANKING et PANEL_RANKING, chaque coach peut éditer son propre ranking, même hors panel. Pour éditer ou verrouiller/déverrouiller celui d'un autre coach, l'auteur et le coach concerné doivent tous deux être sélectionnés dans le panel du ranking. Le coach concerné n'a pas besoin de compte, de personId ou d'email. Le verrou et CLOSED continuent de bloquer les réordonnancements.

Dans Coaches, tous les coaches du tournoi sont affichés avec une case PrimeNG dans une grille à deux colonnes (une sur petit écran). Chaque colonne prend uniquement la largeur nécessaire à ses noms, avec un espacement fixe entre les colonnes et un alignement à gauche. Une icône suit chaque nom : `pi-check` si `attendee.person.personId` et `attendee.person.email` sont renseignés (hors espaces seuls), sinon `pi-exclamation-triangle`. Le tooltip de `pi-check` affiche l'email du coach au survol et au focus clavier. Le triangle est orange si un email est renseigné sans `personId`, avec le tooltip `No account for the email <email>`. Sans email ni `personId`, il est rouge avec le tooltip `Configure the coach to set a person with an account`. Avec un `personId` mais sans email, il reste rouge. Chaque changement de sélection est enregistré immédiatement par la page. Un retrait demande confirmation en INDIVIDUAL_RANKING et PANEL_RANKING ; CONFIGURE ne la demande pas. Le classement individuel du coach retiré, son verrou et ses dates restent inchangés et disponibles comme classement de pratique. Annuler ou échouer conserve la sélection enregistrée.

Le champ `Vote majority: valeur / nombre sélectionné` utilise une largeur compacte de `4rem`, adaptée à deux chiffres, et est enregistré à la sortie du champ. Il exige un entier positif sûr ; les valeurs vides, fractionnaires ou non positives sont refusées. La majorité peut dépasser la taille du panel et ne change jamais automatiquement lors des ajouts/retraits, même si le panel devient vide. Une modification de majorité ou de composition conserve le résultat existant mais le marque STALE s'il avait été calculé. CLOSED rend ces contrôles non modifiables. Aucune requête supplémentaire ni écriture individuelle n'est effectuée par cet onglet.

Dans Coach Ranking, un Select PrimeNG `Coach` au-dessus des listes permet de choisir le coach dont on saisit le classement, notamment pour les coaches sans compte ou qui ne savent pas utiliser l'application. Il contient les coaches sélectionnés, triés par nom court puis identifiant, ainsi que le coach connecté pour son entraînement personnel s'il est hors panel. Sans nom court, le nom complet puis l'identifiant servent de repli. Un coach hors panel voit les rankings des autres coaches sélectionnés en lecture seule et peut éditer uniquement le sien. Le coach connecté est choisi par défaut s'il est disponible, sinon la première option. Un changement de ranking réinitialise ce choix ; le retrait du coach concerné sélectionne un repli valide. Le Select est désactivé pendant les sauvegardes et les chargements ou erreurs des rankings individuels. Changer de coach n'effectue aucune requête ni écriture supplémentaire et annule un glisser-déposer en cours.

Les deux listes prennent la largeur nécessaire à leur contenu, avec un minimum de 200 px chacune, un alignement à gauche et un espacement horizontal de calc(1rem + 20px). Les noms restent sur une seule ligne et participent au calcul de largeur ; la place du défilement vertical est réservée. Sur petit écran, elles sont empilées. La liste de gauche présente les arbitres sélectionnés non classés, par niveau décroissant puis prénom, nom et identifiant. Le titre de droite affiche le nom du coach choisi suivi de `ranking (nombre classé / nbRefereesToRank)`. La liste de droite affiche les positions à partir de 1, au moins N+1 cases remplies ou vides, et un séparateur après N. Les identités reprennent le format de Referees. Chaque arbitre n'apparaît qu'une fois dans les deux listes.

Pendant le glisser-déposer, une copie opaque de la case complète de l'arbitre suit le pointeur dans la page, avec un fond blanc. La case d'origine est masquée pendant le déplacement tout en conservant son emplacement et sa zone de dépôt ; elle redevient visible à la fin du drag. Cette copie est affichée hors de la liste défilante pour éviter tout rognage ; elle remplace l'image native, dont le navigateur impose la transparence. Elle ne bloque pas les cibles de dépôt et disparaît au dépôt, à l'annulation ou à la fermeture du composant ; elle est masquée lorsque le pointeur quitte la page. Un espace de 30 px s'ouvre avant la case survolée dans le ranking du coach choisi pour indiquer la position du dépôt ; il disparaît au dépôt, à l'annulation ou lorsque le pointeur quitte la liste. Le glisser-déposer insère ou déplace à la position visée ; une case vide finale ajoute en fin de classement sans trou dans les données. Un dépôt effectif hors de la liste de droite retire l'arbitre du classement. Échap annule sans sauvegarde. À gauche, l'ajout se fait par un bouton avec une flèche vers la droite, sans texte visible, qui conserve un libellé accessible Add suivi du nom de l'arbitre. À droite, une icône à barres horizontales remplace les boutons Up, Down et Remove et indique le glisser-déposer. Cette icône est accessible au clavier : flèches haut/bas pour déplacer et Suppr pour retirer. L'icône de cadenas ouvert/fermé, suivie du toggle PrimeNG, est alignée avec celui-ci tout à droite sur la même ligne que le ranking du coach choisi. Le contrôle conserve un libellé accessible et une infobulle indiquant son état ; il autorise verrouillage/déverrouillage uniquement pendant les deux phases de classement ; un classement verrouillé ne peut être réordonné. Il est possible de verrouiller un classement vide ou incomplet. Lorsque le classement individuel est verrouillé, les flèches vers la droite des arbitres non classés et les poignées à double barre des arbitres classés sont masquées ; elles réapparaissent au déverrouillage.

Chaque action est enregistrée immédiatement. Le document individuel est créé seulement à la première action permise et les données affichées ne sont remplacées qu'après succès. Un échec conserve l'ordre et le verrou précédents et affiche un message avec un diagnostic dans la console. Un vote sélectionné qui change de contribution marque un résultat existant STALE dans le même batch Firestore ; les classements de pratique ne changent pas la fraîcheur. Les réparations préexistantes au chargement restent actives avant CLOSED, y compris pour les votes verrouillés. CONFIGURE et CLOSED ne créent aucun vote à la consultation ; CLOSED conserve les positions des arbitres manquants et affiche Deleted referee. Sans arbitre sélectionné, Coach Ranking affiche uniquement Configure referees first.

Lorsque Coach Ranking est en lecture seule, un message en donne la raison : CONFIGURE affiche uniquement le message demandant de cliquer sur Individual vote dans la barre supérieure, en masquant les listes et le verrou ; CLOSED indique que le classement est fermé ; un vote verrouillé demande de déverrouiller le cadenas ; un auteur non sélectionné qui consulte le classement d'un autre coach voit la restriction de sélection dans le panel. Sans coach disponible, Configure coaches first remplace les listes. Les messages de configuration des arbitres et de phase CONFIGURE restent prioritaires et masquent aussi le Select. Add et le glisser-déposer restent désactivés tant que ces conditions ne permettent pas l'édition.

### Panel et suppression (étape 5)

Panel affiche un tableau défilant à en-tête fixe : Rank, Panel referee, Panel statistics, Rank, puis un coach par classement individuel existant. Les coaches sélectionnés précèdent les autres ; chaque groupe est trié par nom court puis identifiant, indépendamment du verrou. Les colonnes indiquent Unlocked uniquement pour les classements déverrouillés et Practice hors panel ; la mention Locked est omise, également dans le fichier Excel. Les votes vides restent présents ; la plus longue liste détermine le nombre de lignes. Les cases absentes restent vides et les arbitres manquants dans CLOSED affichent Deleted referee.

Les coaches autorisés à gérer le classement peuvent utiliser Compute en PANEL_RANKING, y compris hors panel. Il utilise les votes verrouillés des coaches sélectionnés, collecte toutes les nominations d'un tour avant admission à la majorité et fige leurs statistiques. Les admissions d'un même tour sont triées par rangs lexicographiques, préfixe le plus long, prénom, nom puis identifiant. N ne limite ni le parcours ni le résultat. Une sauvegarde réussie écrit CURRENT et une date ISO, même pour un résultat vide ; un échec conserve le résultat précédent et sa fraîcheur. Le calcul ne fait aucune requête supplémentaire.

Export télécharge une feuille Excel Panel avec le nom, le statut et l'état du résultat, dont Recompute required si nécessaire, suivis exactement des colonnes et lignes affichées. Le fichier est nommé `<tournament name>-referee-ranking-<ranking name>.xlsx` ; les caractères interdits dans les noms de fichiers sont remplacés par `_`. L'export reste disponible dans CLOSED et ne lance aucun calcul. Sans arbitre sélectionné, Panel affiche uniquement Configure referees first.

Delete ranking dans la barre d'actions demande confirmation en indiquant que tous les rankings individuels, y compris d'entraînement, seront supprimés. Le backend termine la cascade avant de retirer le classement de l'écran ; en cas d'échec, une nouvelle tentative permet de finir la suppression. Après succès, le premier classement restant est sélectionné. Les managers sans rôle de coach n'ont pas cette action. La suppression complète d'un tournoi référence aussi coach-referees-ranking puis tournament-referee-ranking, avec les mêmes requêtes tournamentId, lots et compteurs de progression. L'incompatibilité préexistante des règles de suppression des votes d'upgrade reste hors périmètre et peut bloquer cette cascade indépendamment des rankings.

Les boutons Compute et Export sont placés dans la barre d'actions de la page, dans cet ordre juste avant le bouton de suppression, et sont accessibles aux coaches autorisés à gérer le classement depuis tous leurs onglets lorsqu'un classement est sélectionné. Leurs conditions restent identiques : Compute exige PANEL_RANKING ; les deux boutons sont désactivés pendant une sauvegarde, un chargement, une erreur de chargement des votes ou en l'absence d'arbitres sélectionnés. Panel contient uniquement le tableau ou son message de configuration.

Compute et Export utilisent uniquement les icônes `pi-sort-amount-up-alt` et `pi-download`, respectivement. Les noms des actions restent disponibles dans les infobulles et les libellés accessibles.

Quand Panel est actif, la page occupe toute la hauteur disponible sous la barre d'application de 48 px, comme Referees. Le tableau utilise la hauteur restante sous les actions et les onglets, y compris lorsque les contrôles passent sur plusieurs lignes. Le défilement reste intérieur au tableau, avec son en-tête fixe ; aucune marge fixe de 300 px n'est soustraite à la fenêtre.

Diagnostic Compute du 2026-09-13 : les règles actives autorisaient bien le calcul. Le classement enregistré était CURRENT avec un résultat vide : ses trois votes sélectionnés étaient tous déverrouillés (majorité 2). Le calcul était donc conforme à la spec, mais sans explication visible. Panel explique désormais un résultat CURRENT vide : aucun vote sélectionné verrouillé, ou aucun arbitre atteignant la majorité. Dans une phase ouverte, le premier message invite à verrouiller les rankings dans Coach Ranking puis à recalculer. Aucun verrouillage automatique ni changement d'algorithme n'est introduit. Les vérifications de production ont été effectuées en lecture seule.

Compute est désactivé tant qu'il n'existe pas au moins autant de rankings sélectionnés, verrouillés et contenant un arbitre sélectionné que la majorité requise. Il n'est pas nécessaire que tous les coaches votent. Une infobulle accessible au survol et au focus, portée par le conteneur du bouton désactivé, indique le nombre prêt/requis et les actions à effectuer dans Coach Ranking/Coaches, ou la phase, le chargement ou la sauvegarde à terminer. Le gestionnaire du clic applique les mêmes conditions. Cette demande utilisateur remplace la disponibilité antérieure de Compute sans vote ; l'algorithme et les règles de persistance restent inchangés, et des votes divergents peuvent toujours produire un résultat vide.

Dans le tableau Panel, les valeurs des colonnes 1 (Rank), 3 (Panel statistics) et 4 (Rank répété) sont centrées horizontalement.
Tous les titres de colonnes du tableau Panel sont centrés horizontalement.
