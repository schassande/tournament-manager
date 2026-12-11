# Fonctionnalites de l'application

## Objectif

Tournament Manager aide une equipe d'organisation a preparer un tournoi, structurer les matchs, gerer les officiels et construire les allocations d'arbitrage.

Vu cote utilisateur, l'application couvre 5 besoins :

1. acceder a l'application avec un compte
2. creer et parametrer un tournoi
3. construire le programme des matchs
4. gerer les arbitres et les coaches d'arbitres
5. produire et comparer des allocations d'arbitrage

## Se connecter et retrouver son contexte

L'utilisateur peut :

- se connecter avec un email et un mot de passe
- creer un compte
- etre reconnecte automatiquement lors d'un retour sur l'application
- retrouver le tournoi courant precedemment selectionne

L'application conserve localement :

- le dernier utilisateur connecte
- le tournoi courant
- certains filtres de recherche

La suppression d'un tournoi supprime toutes les donnees Firestore rattachees a son `tournamentId`, notamment les matchs, attendees, affectations, allocations et statistiques d'arbitrage, votes d'upgrade et snapshots FIT. L'interface affiche la progression de cette suppression.

Limites actuelles :

- le mot de passe oublie n'est pas encore implemente
- la page "Mon compte" n'est pas encore disponible

## Creer et configurer un tournoi

La creation passe par un wizard modal en plusieurs etapes. Le mode FIT Import
ouvre ensuite l'import FIT, le mode Draw Designer ouvre la page de substitution
du designer, et le mode manuel ouvre l'accueil du tournoi. Le tournoi et
l'attendee manager initial sont crees dans une transaction Firestore unique.

L'utilisateur peut creer un tournoi puis en definir les principaux parametres :

- nom et description
- pays et region
- dates du tournoi
- terrains
- jours
- parties de journee
- slots horaires
- divisions
- equipes

Lors de la creation, l'application peut pre-remplir un tournoi avec une structure par defaut pour accelerer le demarrage :

- terrains initiaux
- premiere journee
- quelques slots
- divisions et equipes de demonstration

## Organiser la structure sportive

### Terrains

Pour chaque terrain, l'utilisateur peut definir :

- son nom
- son ordre d'affichage
- sa qualite
- la presence ou non d'une captation video

### Jours, parties et slots

Le calendrier du tournoi peut etre decoupe en :

- jours
- parties de journee
- slots de jeu ou de pause

L'utilisateur peut aussi limiter les terrains disponibles sur une partie de journee.

### Divisions et equipes

Chaque tournoi peut contenir plusieurs divisions avec :

- un nom
- un nom court
- une couleur d'affichage
- une liste d'equipes

Les noms complet et court des equipes sont editables depuis la configuration du tournoi et sont sauvegardes automatiquement.

## Construire le programme des matchs

L'utilisateur peut planifier les matchs du tournoi dans une grille organisee par jour et par partie de journee.

Il peut :

- afficher les matchs d'un jour
- ajouter un match
- supprimer un match
- choisir le slot
- choisir le terrain
- choisir la division
- choisir l'equipe A et l'equipe B
- modifier le libelle du match

L'application propose aussi quelques aides pratiques :

- reutilisation intelligente du dernier slot ou terrain lors de l'ajout d'un match
- tri automatique par horaire puis par terrain

Dans la page de planification du draw, les filtres Division, Step et Group du
panneau gauche filtrent uniquement la liste des matchs restant a planifier.
Le filtre Division ne propose que les divisions possedant un draw actif dans un
etat permettant la planification ou l'execution.
La grille des matchs deja alloues reste complete et independante de ces filtres.
La page avertit aussi lorsque certaines divisions n'ont pas de `DivisionDraw`
actif dans un etat permettant la planification ou l'execution, en listant leur
short name. Le pourcentage d'allocation est calcule uniquement sur les matchs
des divisions ayant un draw actif dans l'un de ces etats.

La page publique `View draw`, accessible a l'adresse `/draw/<tournamentId>`,
est disponible aux utilisateurs connectes ou non. Les divisions sont
selectionnees via des onglets. Elle affiche uniquement le draw actif de chaque
division, dans l'ordre des divisions du tournoi, et ne
montre que les steps `PLANIFIED`, `RUNNING` ou `FINISHED`. La page est en
lecture seule ; les donnees manquantes d'un match sont affichees avec `—`.

## Gerer les arbitres et les coaches d'arbitres

## Arbitres

L'utilisateur peut :

- afficher tous les arbitres du tournoi, tries alphabetiquement par prenom puis par nom
- ajouter un arbitre temps plein
- modifier rapidement son identite
- renseigner son niveau, sa categorie et son upgrade
- supprimer un arbitre
- supprimer tous les arbitres du tournoi après confirmation
- ouvrir une popup d'edition plus detaillee

## Player referees

Le tournoi peut fonctionner avec des player referees. Dans ce cas, l'utilisateur peut :

- activer ou desactiver ce mode au niveau du tournoi
- ajouter manuellement un player referee
- creer un player referee pour chaque equipe
- rattacher un player referee a une equipe

Si le mode est coupe alors que des player referees existent deja, l'application demande confirmation avant suppression.

## Coaches d'arbitres

L'utilisateur peut aussi gerer les coaches d'arbitres :

- ajouter un coach
- modifier son identite
- modifier son niveau et son upgrade
- personnaliser ses couleurs d'affichage
- supprimer un coach
- ouvrir une popup d'edition detaillee

## Saisie rapide

Pour accelerer la preparation, l'application sait deja :

- coller plusieurs lignes de donnees pour completer des arbitres
- generer automatiquement un short name dans certains cas

Fonctionnalites encore attendues :

- import CSV
- export CSV
- outillage equivalent plus complet pour les coaches d'arbitres

## Construire des allocations d'arbitrage

## Plusieurs scenarios d'allocation

L'utilisateur n'est pas limite a une seule version. Il peut :

- creer plusieurs allocations tournoi
- renommer une allocation
- dupliquer une allocation
- supprimer une allocation
- choisir l'allocation courante

Cela permet de comparer plusieurs hypotheses avant de retenir la bonne.

## Fragments d'allocation

Chaque allocation peut etre composee de fragments reutilisables :

- sur une journee complete
- sur une partie de journee

L'utilisateur peut :

- creer un fragment
- le selectionner dans une allocation tournoi
- le dupliquer
- le supprimer
- le rendre visible ou non

## Editer finement une allocation

Dans l'editeur detaille, l'utilisateur voit une grille par slot et par terrain avec les matchs du fragment selectionne.

Il peut :

- affecter des arbitres a un match
- affecter des coaches d'arbitres a un match
- se deplacer entre les fragments du tournoi
- renommer le fragment
- mettre en surbrillance certains arbitres

## Productivite dans la grille

L'editeur d'allocation fournit deja des outils de productivite :

- navigation clavier
- selection de cellule
- copier
- couper
- coller
- suppression clavier d'une affectation

## Calculer des statistiques d'allocation

L'application calcule des statistiques sur les allocations d'arbitrage afin d'aider a l'analyse et a l'equilibrage.

Ces statistiques couvrent notamment :

- le nombre de matchs arbitres
- les matchs sur terrains de faible qualite
- les matchs filmes
- la plage horaire couverte
- les coachings recus
- les co-arbitres frequents
- les equipes rencontrees
- le detail des matchs arbitres

Les calculs existent :

- au niveau d'un fragment d'allocation
- au niveau d'une allocation tournoi complete

## S'appuyer sur les referentiels

L'application embarque un referentiel geographique de regions et de pays, utilise pour :

- les fiches personnes
- le parametrage des tournois
- le systeme de badges arbitres selon le pays

## Affecter les Water Carriers

Dans `Referee > Planning`, l'onglet `Water Carrier` utilise uniquement les fragments visibles de l'allocation tournoi courante. `ONLINE_WATER_CARRIER` permet la lecture publique et l'auto-affectation des attendees authentifiés ayant le rôle `Referee` et un compte lié. Un clic sur `Assign myself` ou `Remove my assignment` modifie seulement l'affectation personnelle. Les conflits d'arbitrage, de Water Carrier et les indisponibilités sont bloqués par l'interface ; le nombre de Water Carriers par match est illimité. Les changements des autres utilisateurs apparaissent avec `Refresh` ou après une modification personnelle.

`PRINTED_WATER_CARRIER` permet aux gestionnaires et coaches du tournoi de télécharger le planning en PDF A4 paysage avec les arbitres et quatre lignes pour écrire les noms. Les deux modules peuvent être activés indépendamment. Les affectations sont liées au match et au fragment ; changer de version d'allocation n'en copie pas les données. La réinitialisation des affectations d'arbitres/coaches les conserve.

The `Water carriers stats` tab compares allocation-statistics referee matches with Water Carrier matches for the selected period. It uses exact `attendeeId` and fragment matching, the `Referees List` filters, and a `Refresh` action.

## Extensions possibles

Le code montre deja plusieurs extensions possibles :

- enrichissement de la page d'accueil d'un tournoi
- gestion plus complete des managers de tournoi
- import/export des arbitres
- aide a la recommandation d'affectation
- exploitation future des objets de planning et de draw

## Resume

Pour un utilisateur final, l'application permet deja de mener le cycle principal d'un tournoi :

1. creer le tournoi
2. le structurer
3. planifier les matchs
4. gerer les officiels
5. construire et analyser les allocations d'arbitrage
