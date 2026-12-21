# CLAUDE.md : Tableau tactique de basket (ardoise numérique)

> Ce fichier est la source de vérité du projet. Lis-le en entier avant toute modification.
> En cas d'ambiguïté fonctionnelle, pose une question avant de coder plutôt que de supposer.

---

## 1. Contexte et objectif

Les coachs de basket expliquent systèmes et placements sur une ardoise, à la main : joueurs en cercles, flèches de déplacement, numéros d'ordre, passes, écrans. Ce projet est une **application web qui remplace cette ardoise**.

Le coach (ou son staff) doit pouvoir, en quelques gestes :

1. Placer 1 à 5 joueurs d'une équipe sur un terrain, chacun avec son poste (**G, SG, F, PF, C**).
2. Placer une **deuxième équipe** (adversaire / défense) sur le même terrain.
3. Dessiner **à main levée**, depuis un joueur, une courbe qui représente son **déplacement**.
4. **Numéroter** chaque courbe : le numéro est l'**ordre d'exécution**. Plusieurs courbes peuvent partager le même numéro (déplacements simultanés).
5. Représenter la **balle** (qui la possède, à qui elle est passée) et les **écrans** (qui pose un écran, et où).
6. **Lire le schéma tactique** : une fois les courbes dessinées, lancer une lecture animée où les joueurs (et la balle) **se déplacent sur le terrain en suivant les courbes**, étape par étape, dans l'ordre des numéros.
7. Sauvegarder, rouvrir, exporter l'ardoise (image / PDF / JSON).
8. **Enregistrer des systèmes dans une bibliothèque** pour les retrouver plus tard : les lister, les rouvrir pour les modifier, ou les **revoir** directement en lecture animée.

**Public cible** : coachs et entraîneurs de clubs, souvent sur tablette au bord du terrain, parfois au stylet ou au doigt. L'usage tactile est donc prioritaire, pas un bonus.

**Langue de l'interface** : français par défaut (i18n prévue, voir section 11).

---

## 2. Glossaire métier

| Terme | Définition dans ce projet |
|---|---|
| Ardoise / Play | Un schéma tactique complet (joueurs, actions, balle). Unité de sauvegarde. |
| Équipe | Un groupe de 1 à 5 joueurs. Deux équipes max : `offense` (attaque) et `defense`. |
| Poste | `G` meneur, `SG` arrière, `F` ailier, `PF` ailier fort, `C` pivot. Correspond aux numéros 1 à 5. |
| Étape (step) | Entier >= 1 indiquant l'ordre d'exécution. Toutes les actions d'une même étape sont simultanées. |
| Déplacement (cut / move) | Courbe d'un joueur sans balle. |
| Dribble | Déplacement d'un joueur **avec** la balle. |
| Passe | Transfert de balle d'un joueur à un autre, à une étape donnée. |
| Tir | Le porteur de balle tire vers le panier à une étape donnée (règle 45). La balle part vers le panier et n'a plus de porteur. |
| Note d'étape | Texte libre écrit par le coach pour une étape (champ `stepNotes` du `Play`, règle 46). Affichée dans la carte de l'étape et sur la page PDF de cette étape. |
| Écran (screen) | Un joueur bloque un défenseur pour libérer un coéquipier. Représenté par un trait terminé par une barre perpendiculaire (convention classique des playbooks). |
| Porteur | Joueur qui a la balle à un instant donné. Un seul porteur à la fois. |
| Lecture (playback) | Animation de l'ardoise : les jetons suivent leurs courbes dans l'ordre des étapes. État transitoire, jamais sauvegardé. |
| Timeline | Structure **calculée** à partir du `Play` qui associe à chaque instant `t` la position de chaque joueur et de la balle. |
| Phase | Sous-division d'une étape : phase A (déplacements, dribbles, écrans), puis phase B (une passe ou un tir). |
| Système | Synonyme coach d'une ardoise enregistrée (ex: "Horns", "Flex"). Dans le code, c'est un `Play`. |
| Bibliothèque | Ensemble des systèmes enregistrés sur l'appareil. Permet de lister, rechercher, rouvrir, revoir (lecture), dupliquer, renommer et supprimer des systèmes. |
| Playbook | Liste **ordonnée** de systèmes avec un titre (ex : « Attaque placée U15 »). Ne contient que des références : un système peut être dans plusieurs playbooks. S'exporte en un PDF (une page par étape de chaque système). |
| Lien de partage | Adresse de l'application qui contient tout un système (compressé dans le fragment `#play=...`). L'ouvrir charge ce système comme brouillon non enregistré, sans compte ni serveur. |
| Notes | Explication écrite d'un système (champ `notes` du `Play`, texte libre, lecture seule dans l'interface). Affichée au-dessus de la liste des étapes et sur la page du PDF. |
| Playbook prêt à l'emploi (preset) | Playbook écrit d'avance, livré avec l'application et installé à la demande depuis l'onglet Playbooks (ex : « Pivot sans balle »). Une fois installé, ce sont des systèmes et un playbook ordinaires. |
| Tutoriel | Visite guidée **interactive**, ouverte au premier lancement (et par le bouton « ? » de l'en-tête). Assombrit légèrement la page sauf ce qu'elle explique, avec une bulle. Le coach s'exerce sur une ardoise d'entraînement (placer un joueur, dessiner un déplacement), puis voit « Exemple Tuto » (étapes, lecture). Son ardoise revient à la fermeture. |
| Exemple Tuto | Petit système (dribble, écran, passe, tir, notes, deux actions simultanées) construit en code, affiché pendant les étapes « Parcourez les étapes » et « Lisez le schéma » du tutoriel seulement. Jamais écrit dans la bibliothèque ni dans le brouillon. |
| Fichier playbook | Fichier JSON (`format: "basket-board-playbook"`) qui contient le titre d'un playbook et tous ses systèmes, dans l'ordre. Se réimporte sur n'importe quel appareil. |
| Brouillon | Ardoise en cours d'édition. Elle est sauvegardée automatiquement pour ne rien perdre, mais n'entre dans la bibliothèque que par un enregistrement explicite. |

### Correspondance postes et numéros

| N° | Initiales | Libellé |
|---|---|---|
| 1 | G | Meneur (guard) |
| 2 | SG | Arrière (shooting guard) |
| 3 | F | Ailier (forward) |
| 4 | PF | Ailier fort (power forward) |
| 5 | C | Pivot (center) |

Les initiales **G, SG, F, PF, C** sont celles à afficher dans le cercle du joueur. Un poste ne peut être utilisé qu'une fois par équipe.

### Conventions graphiques (à respecter, ce sont celles que les coachs lisent déjà)

| Élément | Rendu |
|---|---|
| Déplacement sans balle | Trait plein, courbe, flèche à l'extrémité |
| Dribble | Trait ondulé (zigzag lissé), flèche à l'extrémité |
| Passe | Trait pointillé du porteur vers le receveur, flèche à l'extrémité |
| Tir | Flèche **épaisse et creuse** (contour seul, sans remplissage) du tireur vers le panier, à ne pas confondre avec la flèche pleine d'un déplacement (règle 45) |
| Écran | Trait plein terminé par une barre, perpendiculaire par défaut (forme de T) ; le coach peut la tourner (règle 41) |
| Balle | Petit ballon orange accroché au porteur initial |
| Numéro d'étape | Pastille numérotée posée près du début de la courbe |
| Équipe 1 (attaque) | Cercles pleins, couleur principale (bleu par défaut) |
| Équipe 2 (défense) | Cercles avec bordure marquée, couleur secondaire (rouge par défaut) |
| Affichage "Numéros" (option) | Mêmes cercles que les postes, avec le numéro du poste (1 à 5) à la place des initiales (décision 2) |
| Affichage "Croix" (option) | Chaque joueur est une simple croix : bleue pour l'attaque, rouge pour la défense, sans initiales (décision 2) |

---

## 3. Périmètre fonctionnel

### 3.1 MVP (jalons M1 à M5)

- Terrain **demi-terrain** par défaut, bascule **terrain complet**.
- Placement des joueurs par glisser-déposer depuis une palette (postes disponibles par équipe).
- Déplacement d'un joueur déjà posé, suppression, changement de poste.
- Deux équipes sur le terrain, couleurs distinctes.
- Dessin à main levée d'une courbe depuis un joueur, avec lissage.
- Numérotation : chaque action a un numéro d'étape modifiable. Plusieurs actions peuvent avoir le même numéro.
- Outils : **déplacement**, **passe**, **tir**, **écran**. Pas d'outil dédié au dribble : un déplacement du porteur de balle est automatiquement un **dribble** (décision 19).
- Balle : définition du porteur initial, mise à jour logique du porteur après chaque passe.
- Annuler / rétablir (undo / redo), effacer tout.
- **Sélection multiple** d'actions d'une même étape, pour changer leur étape ou les supprimer ensemble.
- **Vue par étape** pendant la mise en place : afficher toutes les courbes, une seule étape, la prochaine étape, ou aucune courbe.
- **Lecture animée (playback)** : les joueurs se déplacent le long de leurs courbes, étape par étape, la balle suit le porteur et vole lors des passes.
- Contrôles de lecture : lecture / pause, retour au début, étape précédente / suivante, curseur de progression, vitesse (0,5x, 1x, 2x).
- Sauvegarde locale (navigateur) et export / import JSON.
- **Bibliothèque de systèmes** : enregistrer l'ardoise courante sous un nom, lister les systèmes enregistrés (titre, date de modification, miniature du terrain), rechercher par titre, rouvrir en édition, **revoir** en lecture animée directement depuis la liste, dupliquer, renommer, supprimer (avec confirmation).
- Export image (PNG) de l'ardoise.

### 3.2 Après le MVP

- Export de la lecture animée en vidéo (**livré en M6**, décision 22 ; GIF écarté).
- Plusieurs ardoises regroupées en un "playbook" (**livré en M6** : playbooks ordonnés, décision 20).
- Synchronisation de la bibliothèque entre appareils (le lien de partage de M7 couvre l'envoi d'un système).
- Export PDF multi-pages (**livré en M6** par l'impression du navigateur, décision 21).
- Partage par lien (**livré en M7**, sans compte ni serveur : décision 23).
- Tir et notes par étape (décisions 30 et 31, règles 45 et 46) : **livrés**.
- Tutoriel de premier lancement (décision 28) et fichiers JSON de playbooks, export et import (décision 29, règles 42 à 44) : **livrés**.
- Comptes utilisateurs.
- Annotations texte libres.
- Terrain NBA en plus de FIBA.
- PWA installable, mode hors ligne (**livré en M7**, décision 24).

### 3.3 Hors périmètre (pour l'instant)

- Statistiques de match, chronomètre, composition d'équipe, gestion de club.
- Intelligence artificielle de suggestion de systèmes.
- Édition collaborative temps réel.

---

## 4. Règles métier (invariants à ne jamais casser)

1. Une équipe contient **0 à 5 joueurs**, chacun avec un poste **unique** dans l'équipe.
2. Il y a **au plus 2 équipes** par ardoise.
3. Un joueur appartient à une seule équipe.
4. Une action (déplacement, dribble, passe, écran) a **toujours** un numéro d'étape `>= 1`.
5. **Plusieurs actions peuvent partager la même étape**, y compris de joueurs différents. Un même joueur ne peut pas avoir deux actions avec courbe (déplacement, dribble ou écran) dans la même étape. En revanche il peut se déplacer et recevoir une passe dans la même étape si l'ordre logique est défini par la règle 9.
6. Il y a **un seul porteur de balle** à tout instant. Le porteur initial est choisi parmi les joueurs de l'équipe qui a la balle (attaque).
7. **Dribble** : un déplacement du porteur courant de l'étape (porteur au début de l'étape) **est** un dribble, tout autre déplacement est sans balle. Le type (`move` / `dribble`) est **déduit** de la possession et recalculé après chaque modification ; il n'est jamais choisi par le coach (décision 19).
8. **Passe** : l'émetteur doit être le porteur à cette étape, le receveur est un autre joueur de la même équipe. Après la passe, le receveur devient porteur.
9. Dans une même étape, l'ordre d'évaluation est : (a) déplacements, dribbles et écrans, (b) passe ou tir. La position utilisée pour une passe est donc la **position d'arrivée** de chaque joueur à cette étape.
10. **Position d'un joueur à l'étape n** = point final de sa dernière action de déplacement, dribble ou écran d'une étape `<= n`, sinon sa position initiale (décision 17 : le poseur reste à l'emplacement de son écran).
11. **Écran** : le poseur est un joueur, la fin de la courbe indique l'emplacement de l'écran. La cible (défenseur ou coéquipier bénéficiaire) est optionnelle. L'orientation de la barre se règle (règle 41).
12. Supprimer un joueur supprime toutes les actions qui lui sont liées (avec confirmation s'il y en a).
13. Supprimer ou renuméroter une étape ne doit jamais créer de trou incohérent : les étapes sont **normalisées** automatiquement (1, 2, 3...) sans changer l'ordre relatif (décision 16).
14. Toutes les coordonnées sont stockées en **coordonnées normalisées** (voir section 7), jamais en pixels.

### Règles de lecture animée

15. La lecture est **dérivée** du `Play` (via `buildTimeline`) et ne le **modifie jamais** : `Player.start` reste intact, la position animée vit uniquement dans l'état de lecture.
16. Les étapes se jouent dans l'ordre croissant, **sans chevauchement** : l'étape n+1 démarre quand l'étape n est terminée.
17. Chaque étape comporte deux phases : **phase A** (tous les déplacements, dribbles et écrans de l'étape, en simultané), puis **phase B** (la passe ou le tir de l'étape). Comme il n'y a qu'un seul porteur à la fois, une étape contient **au plus une action de balle** (une passe ou un tir).
18. En phase A, un joueur suit **exactement** la courbe dessinée, du premier au dernier point, avec un paramétrage par **longueur d'arc** (pas de vitesse qui varie selon la densité des points).
19. Les actions d'une même étape sont **synchronisées** : elles démarrent et finissent ensemble. La durée de la phase A est `max(longueur des courbes) / vitesse de base`, bornée par une durée minimale et maximale (valeurs par défaut en section 9).
20. Un joueur sans action à une étape **reste immobile** à sa dernière position.
21. La balle est **attachée au porteur** (elle suit sa position, y compris pendant un dribble). Pendant une passe, elle vole en **ligne droite** de l'émetteur au receveur, aux positions d'arrivée de la phase A, puis s'attache au receveur.
22. Les écrans n'ont pas de mouvement propre au-delà de la courbe du poseur : à la fin de la courbe, la barre d'écran s'affiche et reste visible jusqu'à la fin de l'étape.
23. Pendant la lecture, **l'édition est désactivée** (mode lecture seule). Quitter la lecture restaure l'affichage des positions initiales.
24. La lecture reste cohérente même si une action est invalide : une incohérence (ex: passe émise par un non-porteur) interrompt la lecture avec un message clair, jamais un comportement silencieux.

### Règles de la bibliothèque

25. Chaque système enregistré a un `id` unique et stable. Réenregistrer un système ouvert **met à jour** cette entrée (même `id`, `updatedAt` rafraîchi), il n'en crée pas une nouvelle. "Enregistrer sous" et "Dupliquer" créent un nouvel `id`.
26. Un système rouvert est **identique** à celui enregistré (round-trip sans perte) et se rejoue de la même façon.
27. Enregistrer, renommer ou supprimer un système ne modifie **jamais** un autre système de la bibliothèque.
28. Le titre est obligatoire (non vide après `trim`). Deux systèmes peuvent porter le même titre (ils sont distingués par leur `id`), mais l'interface le signale.
29. Ouvrir un autre système alors que l'ardoise courante a des **modifications non enregistrées** demande confirmation (enregistrer / abandonner / annuler).
30. "Revoir" un système depuis la bibliothèque l'ouvre en **lecture seule** et lance la lecture animée. Rien n'est réécrit dans la bibliothèque tant que le coach ne repasse pas en édition et n'enregistre pas.
31. Une entrée illisible (JSON corrompu, `schemaVersion` inconnue) est signalée et isolée dans la liste, elle ne fait pas planter la bibliothèque.

### Règles des playbooks

32. Un playbook a un `id` unique, un titre **non vide** (après `trim`) et une liste **ordonnée** de systèmes, chacun **au plus une fois**. Seuls des systèmes existants peuvent y être ajoutés.
33. Un système peut appartenir à plusieurs playbooks. Supprimer un système de la bibliothèque le **retire de tous les playbooks**, qui restent en place.
34. Supprimer un playbook, ou en retirer un système, ne supprime **jamais** de système de la bibliothèque.
35. L'ordre du playbook est l'**ordre des pages** du PDF exporté, précédées d'une couverture avec sommaire. Chaque système y occupe **une page par étape**, dans l'ordre des étapes (une seule page, le placement, s'il n'a aucune action).

### Règles du partage

36. Un lien de partage contient **tout** le système (forme canonique de `toJSON`) : l'ouvrir redonne une ardoise **identique** (même contenu, même lecture), sans serveur. Il passe par les mêmes validations que l'import JSON (`fromJSON`) ; un lien abîmé, tronqué ou d'une version inconnue est **signalé** et ne modifie pas l'ardoise.
37. Ouvrir un lien charge le système comme **brouillon non enregistré** : rien n'est écrit dans la bibliothèque sans « Enregistrer » (nouvel `id`, règle 25). Si l'ardoise courante a des modifications non enregistrées, la règle 29 s'applique. Le fragment est retiré de l'adresse une fois lu : recharger la page ne rouvre pas le lien.

### Règles des notes et des playbooks prêts à l'emploi

38. Installer un preset ajoute à la bibliothèque les systèmes **manquants** (id stable `preset-<slug>-<système>`) et **n'écrase jamais** un système déjà présent, même modifié (règle 27).
39. Un preset ne s'installe qu'à la demande (bouton de l'onglet Playbooks), jamais au démarrage. Si son playbook (`preset-<slug>`) existe déjà, l'installation ne change rien. Le supprimer permet de le réinstaller ; ses systèmes, eux, restent.
40. `notes` est optionnel, de type texte. Il n'entre pas dans `contentKey` (règle 29), voyage dans le JSON, le lien de partage et la duplication, et disparaît avec « Effacer tout ». Un `notes` qui n'est pas du texte rend l'import invalide (règle 36).

### Règles du fichier playbook

42. Un **fichier playbook** est un JSON `{ "format": "basket-board-playbook", "schemaVersion": 1, "title", "plays": [...] }` : le titre et **tous** les systèmes du playbook, dans l'ordre des pages, chacun sous sa forme canonique (`toJSON`). Il passe par les mêmes validations que l'import JSON (`fromObject`, règle 36) et se lit **tout ou rien** : un seul système invalide, un titre vide, deux systèmes de même `id` ou une version inconnue refusent tout le fichier, sans rien écrire.
43. **Importer ne remplace jamais un système existant** (règle 27) : un système de même `id` et même contenu (`contentKey`) est réutilisé sans écriture ; un `id` déjà pris par un contenu différent est ajouté sous un nouvel `id` ; un `id` libre est conservé. Le playbook importé reçoit toujours un nouvel `id` et garde l'ordre du fichier. Réimporter deux fois le même fichier ne duplique donc aucun système (il crée un second playbook).
44. **Plusieurs fichiers de systèmes** choisis ensemble dans l'onglet Playbooks forment un nouveau playbook, dans l'ordre de sélection ; le titre est demandé (obligatoire, règle 32), l'annuler n'écrit rien. Un fichier playbook donné à « Importer JSON » de l'onglet Systèmes est refusé avec un message qui renvoie à l'onglet Playbooks.

### Règles du tir et des notes d'étape

45. **Tir** : un tir est une action sans tracé (`type: 'shot'`, joueur et étape). Seul le **porteur** de balle au début de l'étape peut tirer (règles 6 et 8, mêmes erreurs `NO_BALL` / `NOT_BALL_HOLDER`). Il se joue en **phase B**, à la position d'arrivée du tireur (règle 9), vers le panier : celui du demi-terrain, le plus proche du tireur sur le terrain complet. Une étape contient **au plus une passe ou un tir** (règle 17). Après un tir **plus personne n'a la balle** : une passe ou un tir ultérieur est incohérent (`NO_BALL`), un déplacement n'est plus un dribble. Pendant la lecture, la balle vole du tireur au panier (0,7 s) et y reste jusqu'à la fin, **centrée sur l'arceau** : le décalage « ballon à la main » (en haut à droite du jeton) s'efface pendant le vol (`Frame.ballOffset` de 1 à 0), sur le plateau comme dans la vidéo. Le tir se dessine par une flèche épaisse et creuse (CLAUDE.md 2) ; il se pose en touchant le tireur avec l'outil Tir.
46. **Notes d'étape** : `stepNotes` est une liste de `{ step, text }`, triée par étape, une note au plus par étape, texte non vide. Une note n'existe que pour une étape qui **existe** : elle **suit** son étape quand les étapes sont renumérotées (règle 13) et **disparaît** avec elle. Vider le texte efface la note. Contrairement à `notes` (règle 40) elle s'édite : elle compte dans `contentKey` (modification annulable, point « modifié ») ; absente, la clé reste celle d'avant son existence. Elle voyage dans le JSON, le lien de partage, la duplication et le fichier playbook, et disparaît avec « Effacer tout ». **Pendant la lecture**, la note de l'étape en cours s'affiche **sur le côté**, en haut de la colonne des étapes (`PlaybackNote`, hors du panneau estompé) ; sur tablette le panneau Étapes s'ouvre le temps de la lecture si le système a des notes. **À l'export vidéo**, une case « Ajouter les notes des étapes » (cochée, proposée seulement si le système en a) ajoute un panneau à droite du terrain qui montre la note de l'étape en cours, texte réduit jusqu'à tenir dans la hauteur. Un `stepNotes` mal formé rend l'import invalide (règle 36) ; une note d'une étape inexistante est ignorée.

47. **Glisser-déposer des actions** : dans la colonne des étapes, la poignée ⠿ d'une action la déplace (souris, doigt ou stylet) vers une autre place de sa carte (ordre d'affichage), vers une autre étape, ou vers la zone « nouvelle étape » (étape suivante) qui apparaît pendant le glisser. `moveAction(play, id, step, index)` applique les mêmes contrôles que le changement d'étape (règles 5, 8, 17 et possession : tout ou rien) puis normalise (règle 13) ; une étape vidée disparaît avec sa note. Un seul Ctrl+Z annule le déplacement. L'ordre dans l'étape n'a aucun effet sur la lecture (actions simultanées).

48. **Insérer une étape** : entre deux cartes de la colonne des étapes (et avant la première), « Insérer une étape ici » décale d'un numéro les étapes suivantes (actions et notes, `insertStep`) et affiche l'étape vide ainsi libérée, où l'on dessine ou glisse des actions. L'étape vide n'est **pas** une étape (règle 13) : elle disparaît à la prochaine normalisation si on n'y met rien, « Retirer l'étape vide » la retire tout de suite, et la forme canonique (JSON, lien, enregistrement, brouillon relu) est toujours sans trou. Un bouton « Ajouter une étape » sous la dernière carte affiche l'étape suivante vide (sans rien écrire, « Retirer l'étape vide » y renonce). Dans les deux cas l'outil Déplacement est présélectionné : les actions dessinées vont dans l'étape affichée (CLAUDE.md 9, vue par étape).

### Règle de l'orientation d'un écran

41. La barre d'un écran est **perpendiculaire à la fin de la courbe** par défaut. Le coach peut la tourner : `barAngle`, en degrés entiers dans **(-90, 90]** (une barre tournée de 180° est la même), positif dans le sens des aiguilles d'une montre, **relatif à cette perpendiculaire** (il reste juste en changeant de terrain ou en raccrochant la courbe). Il ne change ni les positions, ni la lecture, ni la cible. Absent = 0 : revenir à 0 retire le champ. C'est une modification de l'ardoise (`contentKey`, annulable).

---

## 5. Stack technique et justification

| Besoin | Choix | Pourquoi |
|---|---|---|
| UI | **React 18 + TypeScript (strict)** | Écosystème, typage du modèle métier |
| Build | **Vite** | Démarrage rapide, configuration minimale |
| État | **Zustand** (+ middleware d'historique pour undo/redo) | Léger, adapté à un état d'éditeur |
| Rendu | **SVG** | Hit-testing natif, sélection d'éléments, export vectoriel simple, zoom sans perte |
| Entrées | **Pointer Events** | Une seule API pour souris, doigt et stylet |
| Tracé libre | Capture de points + **simplification (Ramer-Douglas-Peucker)** + lissage (Catmull-Rom ou `perfect-freehand`) | Courbes propres même au doigt |
| Animation | **`requestAnimationFrame`** + horloge maison, interpolation sur longueur d'arc | Contrôle total (pause, vitesse, curseur), aucune dépendance. Pas de lib d'animation au MVP. |
| Tests unitaires | **Vitest** | Intégré à Vite |
| Tests E2E | **Playwright** | Test du tracé tactile et des exports |
| Style | **CSS Modules** ou Tailwind (à trancher, voir section 12) | |
| Lint / format | ESLint + Prettier | |

**Pourquoi SVG et pas Canvas ?** Le nombre d'éléments est faible (une dizaine de joueurs, quelques dizaines de courbes). SVG offre sélection, survol, suppression et export sans réécrire un moteur de picking. Si des problèmes de performance apparaissent au tracé, on peut dessiner la courbe **en cours** sur un `<canvas>` superposé et la convertir en SVG au relâchement.

**Pas de backend pour le MVP.** Tout vit dans le navigateur. Le modèle de données est pensé pour être sérialisable en JSON afin de brancher une API plus tard.

---

## 6. Architecture

### 6.1 Principes

- **Séparer le domaine de l'affichage.** Le dossier `domain/` ne dépend ni de React ni du DOM. Il contient types, règles métier, calculs de position et de possession, et il est testé en unitaire.
- **Le store est la seule source de vérité.** Les composants lisent le store et émettent des commandes, ils ne détiennent pas d'état métier.
- **Toute modification passe par une commande** (`addPlayer`, `startStroke`, `commitAction`...) qui valide les invariants de la section 4 avant d'écrire dans le store. Ces commandes alimentent l'historique undo/redo.
- **Coordonnées normalisées partout** dans le domaine. La conversion pixels <-> terrain n'existe que dans `rendering/`.
- **Pas de logique métier dans les composants.**

### 6.2 Structure du dépôt

```
basket-board/
├── CLAUDE.md
├── package.json
├── vite.config.ts
├── src/
│   ├── domain/                # Pur TypeScript, sans React
│   │   ├── types.ts           # Play, Team, Player, Action, Ball...
│   │   ├── rules.ts           # Validation des invariants (section 4)
│   │   ├── play.ts            # Opérations pures : addPlayer, movePlayer, removePlayer, setCourtType...
│   │   ├── positions.ts       # Position d'un joueur à l'étape n
│   │   ├── possession.ts      # Porteur de balle à l'étape n, incohérences de possession
│   │   ├── steps.ts           # Normalisation / renumérotation des étapes
│   │   ├── stepView.ts        # Vue par étape de la mise en place : courbes visibles, positions et porteur au début de l'étape
│   │   ├── selection.ts       # Sélection de plusieurs actions d'une même étape
│   │   ├── printPages.ts      # Pages du PDF (une par étape) et situation d'une étape
│   │   ├── screenAngle.ts     # Orientation de la barre d'un écran (règle 41)
│   │   ├── court.ts           # Dimensions FIBA en mètres (longueurs réelles)
│   │   ├── arcLength.ts       # Longueurs cumulées et interpolation le long d'une courbe
│   │   ├── playbook.ts        # Playbook : création, ajout, retrait, ordre, nettoyage, sérialisation (règles 32 à 35), fichier playbook et plan d'import (règles 42 et 43)
│   │   ├── timeline.ts        # buildTimeline(play), sample(timeline, play, t), cursorAt, pur
│   │   └── serialization.ts   # JSON <-> Play : version, migrations, forme canonique, contentKey
│   ├── store/
│   │   ├── playStore.ts       # État de l'ardoise + commandes
│   │   ├── uiStore.ts         # Outil actif, sélection, affichage des joueurs (postes / numéros / croix), mode
│   │   ├── libraryStore.ts    # Liste des systèmes, recherche, système ouvert, état "modifié"
│   │   ├── libraryCommands.ts # Enregistrer, ouvrir, revoir, dupliquer, renommer, supprimer, import / export, brouillon auto
│   │   ├── dialogStore.ts     # Boîtes de dialogue (choix à plusieurs boutons, saisie d'un titre)
│   │   ├── playbookCommands.ts # Créer, renommer, supprimer un playbook ; ajouter, retirer, ordonner ses systèmes
│   │   ├── exportCommands.ts  # Export PDF (impression) d'un playbook ou de l'ardoise, export vidéo de la lecture
│   │   ├── printStore.ts      # Document à imprimer en cours
│   │   ├── exportStore.ts     # Progression et annulation de l'export vidéo
│   │   ├── presetCommands.ts  # Installer un playbook prêt à l'emploi (règles 38 et 39)
│   │   ├── tutorialStore.ts   # Tutoriel : actif, étape, ardoise et panneaux mis de côté
│   │   ├── tutorialCommands.ts # Lancer (premier lancement, bouton « ? »), étapes, fermer
│   │   ├── shareCommands.ts   # Partager l'ardoise courante (copier / envoyer), ouvrir un lien reçu
│   │   ├── commands.ts        # Enchaînements d'interface (confirmations, messages d'erreur)
│   │   ├── strokeStore.ts     # Tracé en cours (aperçu isolé, redessiné à chaque pointermove)
│   │   └── history.ts         # Undo / redo
│   ├── rendering/
│   │   ├── court/fiba.ts      # Géométrie FIBA d'une moitié de terrain, en mètres
│   │   ├── coords.ts          # Normalisé <-> mètres (unité du viewBox) <-> écran
│   │   ├── boardHandle.ts     # Conversion écran -> terrain accessible hors du plateau (palette)
│   │   ├── geometry.ts        # Distances, longueur de polyligne, point à une distance donnée
│   │   ├── stroke.ts          # Simplification et lissage des tracés
│   │   ├── markers.ts         # Flèches, zigzag dribble, pointillé, barre d'écran
│   │   ├── actionShapes.ts    # Géométrie d'affichage de chaque type d'action (trait, pointe, barre, pastille)
│   │   ├── bubble.ts          # Placement d'une bulle d'aide à côté d'un élément, zones éclairées (tutoriel)
│   │   ├── picking.ts         # Joueur le plus proche d'un point (cible d'un écran)
│   │   ├── tokenText.ts       # Affichage des joueurs : TokenStyle, numéro du poste, texte du jeton
│   │   ├── videoLegend.ts     # Légende des tracés en bas de la vidéo (types présents seulement)
│   │   └── canvasFrame.ts     # Rendu d'une frame de lecture sur canvas 2D (export vidéo)
│   ├── playback/
│   │   ├── engine.ts          # Boucle requestAnimationFrame, horloge (dt plafonné), vitesse ; registre du rendu des frames
│   │   └── playbackStore.ts   # État de lecture : idle / playing / paused / ended, t, vitesse, étape et phase en cours
│   ├── components/
│   │   ├── App.tsx            # Mise en page + raccourcis clavier
│   │   ├── Board.tsx          # Conteneur SVG + gestion des Pointer Events
│   │   ├── Court.tsx          # Terrain (décoratif, sans événements)
│   │   ├── PlayerToken.tsx
│   │   ├── Ball.tsx           # Ballon accroché à un jeton (porteur initial, ou final estompé)
│   │   ├── SelectionPanel.tsx # Joueur sélectionné : changer de poste, donner la balle, supprimer
│   │   ├── Toast.tsx          # Messages d'erreur
│   │   ├── Dialog.tsx         # Boîte de dialogue modale (dialogStore)
│   │   ├── ActionPath.tsx     # Rend une action selon son type
│   │   ├── ActionPanel.tsx    # Action sélectionnée : numéro d'étape, cible d'un écran, suppression
│   │   ├── GhostToken.tsx     # Dernière position d'un joueur, poignée du tracé suivant
│   │   ├── StrokePreview.tsx  # Aperçu du tracé en cours
│   │   ├── StepBadge.tsx
│   │   ├── Toolbar.tsx        # En-tête : application et actions en haut, outils de dessin dessous
│   │   ├── Icon.tsx           # Icônes au trait de l'interface (SVG, décoratives)
│   │   ├── Logo.tsx           # Logo : ballon tracé à la craie (même dessin que public/icons/icon.svg)
│   │   ├── PlayerPalette.tsx
│   │   ├── StepPanel.tsx      # Colonne de droite : étapes (cartes cliquables), notes, incohérences à corriger
│   │   ├── StepNote.tsx       # Note d'une étape : ajouter, modifier, effacer (règle 46)
│   │   ├── PlaybackNote.tsx   # Note de l'étape en lecture, en haut de la colonne des étapes
│   │   ├── ScreenHandle.tsx   # Poignée de rotation de la barre de l'écran sélectionné
│   │   ├── PanelTab.tsx       # Tablette : onglet qui ouvre ou ferme un panneau latéral
│   │   ├── useMediaQuery.ts   # Requête média suivie ; COMPACT_LAYOUT
│   │   ├── PlaybackControls.tsx # Lecture, pause, reset, étape +/-, curseur, vitesse, courbes, quitter
│   │   ├── StepViewBar.tsx    # En édition : « Afficher » toutes les courbes, une étape, la suivante, aucune
│   │   ├── LibraryPanel.tsx   # Tiroir Bibliothèque, onglets Systèmes / Playbooks
│   │   ├── SystemsTab.tsx     # Systèmes : rechercher, ouvrir, revoir, dupliquer, renommer, supprimer, imports / exports
│   │   ├── Tutorial.tsx       # Tutoriel : voile léger, cadre sur l'élément, bulle
│   │   ├── PlaybooksTab.tsx   # Playbooks : liste, création, détail (ordre, retrait, ajout), export PDF
│   │   ├── PlayThumbnail.tsx  # Miniature SVG calculée à partir du Play (rien n'est stocké en image)
│   │   ├── StaticBoard.tsx    # Ardoise figée d'une étape (mêmes composants que le plateau, sans interaction) pour l'impression
│   │   ├── StepLegend.tsx     # Légende écrite des étapes (« G : dribble », « Passe G → SG »)
│   │   ├── PrintView.tsx      # Document imprimable : couverture + sommaire, une page par étape
│   │   ├── ExportProgress.tsx # Progression de l'export vidéo, avec Annuler
│   │   └── AppStatus.tsx      # Barre d'outils : témoin « Hors ligne », bouton « Installer »
│   ├── persistence/
│   │   ├── localStorage.ts    # Adaptateur clé / valeur injectable (clés préfixées, erreur de quota), mémoire pour les tests
│   │   ├── library.ts         # Bibliothèque : list, get, save, remove + copyAs / renamed, recherche, titres en double
│   │   ├── draft.ts           # Brouillon courant et préférences d'affichage
│   │   ├── playbooks.ts       # Playbooks enregistrés (basket-board:playbook:<id>)
│   │   ├── video.ts           # Enregistrement vidéo : canvas + MediaRecorder (MP4 ou WebM)
│   │   ├── importFile.ts      # Fichier JSON importé : système ou playbook
│   │   ├── tutorial.ts        # « Tutoriel vu » et premier lancement
│   │   ├── share.ts           # Lien de partage : Play <-> fragment #play=z.<base64url(deflate-raw)>
│   │   └── exporters.ts       # PNG, JSON, téléchargement
│   ├── pwa/
│   │   ├── pwaStore.ts        # Réseau (hors ligne), invitation à installer, aide iPad
│   │   ├── register.ts        # Service worker (production), installation, stockage durable
│   │   └── sw-template.js     # Service worker, complété au build (version, liste des fichiers)
│   ├── content/
│   │   ├── tutorial.ts        # Étapes du tutoriel (éclairé, utilisable, ardoise, repère, geste)
│   │   ├── tutorialTasks.ts   # Gestes demandés (placer, dessiner) : critères tolérants, purs
│   │   ├── tutorialExample.ts # « Exemple Tuto », système affiché pendant le tutoriel
│   │   └── presets/           # Playbooks prêts à l'emploi (décisions 25 et 26)
│   │       ├── builder.ts     # Description en mètres -> Play, via addPlayer / addAction (mêmes règles que le dessin à la main)
│   │       ├── spots.ts       # Emplacements de référence (aile, coin, coude, bloc...) et défense « côté panier » (guarded)
│   │       ├── gOffBall.ts    # « Meneur sans balle » : 8 systèmes avec notes
│   │       ├── sgOffBall.ts   # « Arrière sans balle » : 8 systèmes avec notes
│   │       ├── fOffBall.ts    # « Ailier sans balle » : 8 systèmes avec notes
│   │       ├── pfOffBall.ts   # « Ailier fort sans balle » : 10 systèmes avec notes
│   │       ├── cOffBall.ts    # « Pivot sans balle » : 8 systèmes avec notes
│   │       └── index.ts       # PRESET_PLAYBOOKS (un par poste, champ `focus`), buildPresetPlays
│   ├── i18n/
│   └── main.tsx               # Brouillon, PWA, rendu, puis lien de partage éventuel (#play=...)
├── public/
│   ├── manifest.webmanifest   # Nom, couleurs, icônes, affichage « standalone »
│   └── icons/                 # icon.svg (source), PNG 192 / 512 / maskable / apple-touch-icon
├── scripts/
│   └── vite-pwa.ts            # Plugin Vite : génère dist/sw.js (liste des fichiers + version)
├── tests/
│   ├── unit/
│   └── e2e/
└── docs/
```

### 6.3 Diagramme de composants

```mermaid
flowchart LR
    subgraph UI[Couche UI - React]
        Board[Board SVG]
        Toolbar
        Palette[PlayerPalette]
        StepPanel
    end

    subgraph State[Couche état - Zustand]
        PlayStore[playStore]
        UiStore[uiStore]
        History[history undo/redo]
    end

    subgraph Domain[Domaine - TypeScript pur]
        Rules[rules.ts]
        Positions[positions.ts]
        Possession[possession.ts]
        Steps[steps.ts]
        Serial[serialization.ts]
    end

    subgraph Render[Rendu]
        Court[court]
        Coords[coords.ts]
        Stroke[stroke.ts]
        Markers[markers.ts]
    end

    subgraph Playback[Lecture animée]
        Controls[PlaybackControls]
        PbStore[playbackStore]
        Engine[engine rAF]
        Timeline[domain/timeline.ts]
        Arc[domain/arcLength.ts]
    end

    subgraph Persist[Persistance]
        LS[localStorage]
        Lib[library.ts]
        Export[exporters]
    end

    LibPanel[LibraryPanel] --> LibStore[libraryStore]
    LibStore --> Lib
    LibStore --> PlayStore
    LibStore --> PbStore

    Board --> PlayStore
    Board --> UiStore
    Toolbar --> UiStore
    Palette --> PlayStore
    StepPanel --> PlayStore

    PlayStore --> Rules
    PlayStore --> Positions
    PlayStore --> Possession
    PlayStore --> Steps
    PlayStore --> History

    Board --> Court
    Board --> Coords
    Board --> Stroke
    Board --> Markers

    Controls --> PbStore
    PbStore --> Engine
    Engine --> Timeline
    Timeline --> Arc
    Timeline --> Positions
    Timeline --> Possession
    Engine --> Board
    PbStore --> PlayStore

    PlayStore --> Serial
    Lib --> Serial
    Lib --> LS
    Serial --> Export
```

---

## 7. Modèle de données

### 7.1 Système de coordonnées

- Repère **normalisé** : `x` et `y` dans `[0, 1]`.
- L'origine `(0, 0)` est le coin supérieur gauche du **terrain affiché**.
- Pour le demi-terrain, `y = 0` est la ligne de fond (côté panier) et `y = 1` la ligne médiane. Pour le terrain complet, on utilise `x` sur la longueur (0 à 1 = 28 m) et `y` sur la largeur (0 à 1 = 15 m), orientation horizontale. L'orientation d'affichage est un paramètre de rendu, pas du modèle.
- Dimensions de référence **FIBA** : terrain 28 m x 15 m, raquette 4,90 m de large, ligne de lancer franc à 5,80 m de la ligne de fond, arc à 3 points à 6,75 m du panier, cercle de non-charge 1,25 m, centre du panier à 1,575 m de la ligne de fond.

### 7.2 Types (référence, à garder synchronisés avec `domain/types.ts`)

```ts
export type Position = 'G' | 'SG' | 'F' | 'PF' | 'C';
export type TeamId = 'offense' | 'defense';

export interface Point {
  x: number;
  y: number;
} // normalisé [0,1]

export interface Player {
  id: string;
  teamId: TeamId;
  position: Position; // unique par équipe
  start: Point; // position initiale
  label?: string; // texte libre optionnel (ex: prénom)
}

export type ActionType = 'move' | 'dribble' | 'pass' | 'shot' | 'screen';

interface BaseAction {
  id: string;
  type: ActionType;
  step: number; // >= 1, peut être partagé
  playerId: string; // acteur (émetteur pour une passe, poseur pour un écran)
}

export interface MoveAction extends BaseAction {
  type: 'move';
  path: Point[]; // courbe lissée, premier point = position de départ
}

export interface DribbleAction extends BaseAction {
  type: 'dribble';
  path: Point[];
}

export interface PassAction extends BaseAction {
  type: 'pass';
  toPlayerId: string; // receveur
}

export interface ShotAction extends BaseAction {
  type: 'shot'; // vers le panier visé : celui du demi-terrain, le plus proche sur le terrain complet
}

export interface ScreenAction extends BaseAction {
  type: 'screen';
  path: Point[]; // trajet du poseur jusqu'à l'emplacement de l'écran
  targetPlayerId?: string; // joueur ciblé par l'écran (optionnel)
  barAngle?: number; // barre tournée, en degrés dans (-90, 90] ; absent = perpendiculaire (règle 41)
}

export type Action = MoveAction | DribbleAction | PassAction | ShotAction | ScreenAction;

export interface StepNote {
  step: number; // >= 1, une étape qui existe
  text: string; // non vide
}

export interface Play {
  schemaVersion: 1;
  id: string;
  title: string;
  court: { type: 'half' | 'full'; standard: 'FIBA' };
  players: Player[];
  initialBallHolderId: string | null;
  actions: Action[];
  notes?: string; // explication écrite, lecture seule (règle 40)
  stepNotes?: StepNote[]; // notes par étape, triées, éditables (règle 46)
  createdAt: string; // ISO 8601
  updatedAt: string;
}

// Playbook (M6) : schéma séparé, il ne référence les systèmes que par leur id.
export interface Playbook {
  schemaVersion: 1;
  id: string;
  title: string; // non vide
  playIds: string[]; // ordre des pages, sans doublon
  createdAt: string;
  updatedAt: string;
}
```

### 7.3 Diagramme de classes

```mermaid
classDiagram
    class Play {
        +string id
        +string title
        +number schemaVersion
        +CourtConfig court
        +string initialBallHolderId
        +string notes
        +StepNote[] stepNotes
        +addPlayer(player)
        +removePlayer(id)
        +addAction(action)
        +removeAction(id)
        +normalizeSteps()
    }

    class CourtConfig {
        +string type
        +string standard
    }

    class Player {
        +string id
        +TeamId teamId
        +Position position
        +Point start
        +string label
    }

    class Point {
        +number x
        +number y
    }

    class Action {
        <<abstract>>
        +string id
        +ActionType type
        +number step
        +string playerId
    }

    class MoveAction {
        +Point[] path
    }

    class DribbleAction {
        +Point[] path
    }

    class PassAction {
        +string toPlayerId
    }

    class ShotAction {
        +Point basket
    }

    class ScreenAction {
        +Point[] path
        +string targetPlayerId
        +number barAngle
    }

    class Playbook {
        +string id
        +string title
        +string[] playIds
        +addPlays(ids)
        +removePlay(id)
        +movePlay(from, to)
    }

    Playbook "*" o-- "*" Play : systèmes ordonnés (par id)
    Play "1" *-- "1" CourtConfig
    Play "1" *-- "0..10" Player
    Play "1" *-- "0..*" Action
    Player "1" --> "1" Point : start
    Action <|-- MoveAction
    Action <|-- DribbleAction
    Action <|-- PassAction
    Action <|-- ShotAction
    Action <|-- ScreenAction
    Action "*" --> "1" Player : acteur
    PassAction "*" --> "1" Player : receveur
    ScreenAction "*" --> "0..1" Player : cible
    MoveAction "1" o-- "*" Point : path
```

---

## 8. Comportements clés et diagrammes

### 8.1 Diagramme de séquence : tracer un déplacement numéroté

Scénario : le coach sélectionne l'outil "déplacement", appuie sur un joueur, trace une courbe, relâche, puis le numéro d'étape est attribué.

```mermaid
sequenceDiagram
    actor Coach
    participant Board as Board (SVG)
    participant UI as uiStore
    participant SS as strokeStore
    participant Stroke as stroke.ts
    participant Cmd as commands.ts
    participant Steps as steps.ts
    participant Store as playStore
    participant Domain as play.ts + rules.ts
    participant Hist as history

    Coach->>UI: choisit l'outil "déplacement"
    Coach->>Board: pointerdown sur un joueur ou son jeton fantôme
    Board->>Store: lastPosition(playerId)
    Store-->>Board: point de départ du tracé
    Board->>Board: setPointerCapture
    Board->>SS: setPoints([départ])

    loop pointermove (points à plus de 2 px du précédent)
        Coach->>Board: déplace le doigt / stylet
        Board->>SS: setPoints(points en mètres)
        SS-->>Board: seul StrokePreview se redessine
    end

    Coach->>Board: pointerup
    Board->>Stroke: processStroke(points) : simplify + smooth
    alt geste trop court
        Stroke-->>Board: null
        Board->>UI: select(playerId) (c'était un tap)
    else tracé valide
        Stroke-->>Board: path lissé
        Board->>Cmd: commitPath(outil, playerId, path normalisé)
        Cmd->>Steps: defaultStep(mode) puis resolveStep (voir 8.2)
        Cmd->>Cmd: move du porteur -> dribble ; écran -> cible devinée
        Cmd->>Store: addAction(action)
        Store->>Domain: addAction : checkAddAction, normalise, requalifie move/dribble, raccroche les courbes
        alt action invalide
            Domain-->>Store: erreur
            Store-->>Cmd: rejet
            Cmd->>UI: notify(message d'erreur)
        else action valide
            Domain-->>Store: nouvelle ardoise
            Store->>Hist: push(snapshot)
            Cmd->>UI: selectAction(id) (panneau pour ajuster l'étape)
            Board-->>Coach: courbe + flèche + pastille numérotée
        end
    end
```

### 8.2 Attribution et édition du numéro d'étape

Règle par défaut : une nouvelle action reçoit `maxStep + 1`, **sauf** si le coach a activé "même étape que la précédente" ou tape directement un numéro dans la pastille. Dans ce cas, l'action rejoint l'étape choisie (déplacement simultané).

```mermaid
flowchart TD
    A[Nouvelle action validée] --> V{Une seule étape affichée ?}
    V -- Oui --> W[step = étape affichée]
    W --> X{Étape déjà prise pour ce joueur ou cette passe ?}
    X -- Oui --> Y[Refuser avec un message, sans décaler]
    X -- Non --> H
    V -- Non --> B{Numéro imposé par le coach ?}
    B -- Oui --> C[step = numéro saisi]
    B -- Non --> D{Mode même étape actif ?}
    D -- Oui --> E[step = étape de la dernière action]
    D -- Non --> F[step = maxStep + 1]
    C --> G{Conflit : le joueur a déjà un move ou dribble à cette étape ?}
    E --> G
    F --> H[Enregistrer l'action]
    G -- Oui --> I[Refuser et proposer l'étape suivante]
    G -- Non --> H
    I --> H
    H --> J[Mettre à jour la possession et les positions]
```

### 8.3 Diagramme de séquence : passe de balle

Deux gestes équivalents : **glisser** du porteur vers le receveur, ou **toucher** le porteur puis le receveur (plus fiable au doigt).

```mermaid
sequenceDiagram
    actor Coach
    participant Board as Board (SVG)
    participant UI as uiStore
    participant Cmd as commands.ts
    participant Store as playStore
    participant Poss as possession.ts
    participant Domain as play.ts + rules.ts

    Coach->>UI: choisit l'outil "passe"
    Coach->>Board: appuie sur le porteur (jeton ou fantôme)
    Board->>Cmd: ballActionError(pass, joueur)
    Cmd->>Poss: holderAtStart(play, étape de la future passe)
    Poss-->>Cmd: porteur au début de l'étape

    alt l'émetteur n'est pas le porteur
        Cmd-->>Board: NO_BALL ou NOT_BALL_HOLDER
        Board->>UI: notify (seul le porteur peut passer)
    else l'émetteur est le porteur
        Board-->>Coach: ligne pointillée qui suit le doigt
        alt relâché sur un autre joueur (glisser)
            Board->>Cmd: commitPass(émetteur, receveur)
        else relâché sur place (tap)
            Board->>UI: setPassFrom(émetteur), "Touche le receveur"
            Coach->>Board: touche le receveur
            Board->>Cmd: commitPass(émetteur, receveur)
        end
        Cmd->>Store: addAction(pass, étape résolue)
        Store->>Domain: checkAddAction (receveur de la même équipe, une passe par étape)
        Domain->>Poss: newPossessionIssue(avant, après)
        alt incohérence
            Domain-->>Store: erreur
            Cmd->>UI: notify(message d'erreur)
        else valide
            Domain-->>Store: nouvelle ardoise
            Store-->>Board: ligne pointillée + flèche, ballon estompé sur le porteur final
            Cmd->>UI: selectAction(id)
        end
    end
```

### 8.4 Diagramme d'états : mode d'interaction du plateau

```mermaid
stateDiagram-v2
    [*] --> Idle

    Idle --> PlacingPlayer : drag depuis la palette
    PlacingPlayer --> Idle : drop sur le terrain
    PlacingPlayer --> Idle : drop hors terrain (annulé)

    Idle --> Armed : tap sur un poste de la palette
    Armed --> Idle : tap sur le terrain (joueur posé)
    Armed --> Idle : nouveau tap sur le même poste ou Échap

    Idle --> MovingPlayer : drag d'un joueur (outil sélection)
    MovingPlayer --> Idle : relâchement

    Idle --> Drawing : pointerdown sur un joueur (outil déplacement ou écran)
    Drawing --> Drawing : pointermove (ajoute des points)
    Drawing --> Idle : pointerup, action valide
    Drawing --> Idle : pointerup, action rejetée

    Idle --> SelectingReceiver : pointerdown sur le porteur (outil passe)
    SelectingReceiver --> Idle : relâché sur un receveur (glisser) ou tap sur un receveur
    SelectingReceiver --> SelectingReceiver : relâché sur place (attend le tap du receveur)
    SelectingReceiver --> Idle : annulation (Échap, tap dans le vide ou nouveau tap sur l'émetteur)

    Idle --> EditingStep : tap sur une pastille
    EditingStep --> Idle : validation du numéro
```

### 8.5 Diagramme d'activité : cycle d'utilisation type

```mermaid
flowchart TD
    S([Début]) --> T[Choisir demi-terrain ou terrain complet]
    T --> P1[Placer les joueurs de l'attaque G, SG, F, PF, C]
    P1 --> P2[Placer l'équipe adverse]
    P2 --> B[Désigner le porteur de balle initial]
    B --> L{Reste-t-il des actions à dessiner ?}
    L -- Oui --> O[Choisir un outil : déplacement, passe, écran]
    O --> D[Dessiner depuis le joueur]
    D --> N[Vérifier ou ajuster le numéro d'étape]
    N --> L
    L -- Non --> V[Relire l'ardoise]
    V --> X[Enregistrer dans la bibliothèque ou exporter]
    X --> E([Fin])
```

### 8.6 Cas d'usage

```mermaid
flowchart LR
    Coach((Coach))
    Coach --- UC1[Placer des joueurs]
    Coach --- UC2[Placer une 2e équipe]
    Coach --- UC3[Dessiner un déplacement]
    Coach --- UC4[Numéroter une action]
    Coach --- UC5[Dessiner une passe]
    Coach --- UC6[Poser un écran]
    Coach --- UC7[Annuler / rétablir]
    Coach --- UC8[Enregistrer un système dans la bibliothèque]
    Coach --- UC11[Retrouver et revoir un système enregistré]
    Coach --- UC9[Exporter PNG / JSON]
    Coach --- UC10[Lire le schéma animé]
    Coach --- UC12[Partager un système par lien]
    UC10 -. utilise .-> UC4
    UC11 -. inclut .-> UC10
    UC12 -. inclut .-> UC8
    UC3 -. inclut .-> UC4
    UC5 -. inclut .-> UC4
    UC6 -. inclut .-> UC4
```

### 8.7 Lecture animée : modèle et construction de la timeline

La timeline est une **structure pure et dérivée** : `buildTimeline(play, options)` la calcule une fois au lancement de la lecture (et à chaque modification du `Play`), puis `sample(timeline, t)` renvoie les positions à l'instant `t` sans effet de bord.

```ts
export interface PlaybackOptions {
  baseSpeed: number; // mètres par seconde (les longueurs sont mesurées en mètres)
  minPhaseA: number; // durée mini d'une phase A, en s
  maxPhaseA: number; // durée maxi d'une phase A, en s
  passDuration: number; // durée d'une passe, en s
  shotDuration: number; // durée du vol d'un tir jusqu'au panier, en s
  pauseBetweenSteps: number; // temps mort entre deux étapes, en s
  screenHold: number; // après un écran : durée mini entre la fin des courbes et l'étape suivante, en s
  easing: boolean; // smoothstep sur chaque courbe, désactivé par défaut
}

export interface PlayerSegment {
  step: number;
  actionId: string;
  tStart: number; // secondes depuis le début de la lecture
  tEnd: number;
  path: Point[];
  cumLengths: number[]; // longueurs d'arc cumulées en mètres, cumLengths[0] = 0
}

export interface BallSegment {
  kind: 'carried' | 'flight' | 'shot' | 'loose'; // loose : la balle reste au panier après un tir
  holderId?: string; // si carried
  fromId?: string; // si flight
  toId?: string; // si flight
  tStart: number;
  tEnd: number;
}

export interface Timeline {
  duration: number;
  stepBounds: { step: number; tStart: number; phaseAEnd: number; tEnd: number }[];
  players: Record<string, PlayerSegment[]>;
  ball: BallSegment[];
  easing: boolean;
  issue: PossessionIssue | null; // règle 24 : la timeline s'arrête avant cette étape
}

export function buildTimeline(play: Play, opts: PlaybackOptions): Timeline;
export function sample(
  tl: Timeline,
  play: Play,
  t: number,
): {
  players: Record<string, Point>;
  ball: Point | null;
  holderId: string | null; // null pendant une passe
};
export function cursorAt(tl: Timeline, t: number): { step: number; phase: 'A' | 'B' | 'done'; index: number } | null;
```

Valeurs par défaut (`DEFAULT_PLAYBACK_OPTIONS`) : `baseSpeed = 5` m/s, `minPhaseA = 0.8`, `maxPhaseA = 3.0`, `passDuration = 0.5`, `shotDuration = 0.7`, `pauseBetweenSteps = 0.25`, `screenHold = 0.9`, `easing = false`. Les longueurs sont mesurées **en mètres** (`court.ts`) et non en coordonnées normalisées : sur le terrain complet (28 x 15), le repère normalisé n'est pas isotrope et la vitesse varierait selon la direction. 5 m/s correspond à peu près aux 0,35 unité normalisée par seconde prévues au départ sur le demi-terrain.

```mermaid
flowchart TD
    A[buildTimeline play, options] --> B[Trier les actions par étape]
    B --> C[Pour chaque étape n]
    C --> D[Phase A : calculer la longueur de chaque courbe move, dribble, écran]
    D --> E[Durée A = clamp de max longueur / baseSpeed entre minPhaseA et maxPhaseA]
    E --> F[Créer un PlayerSegment par action sur la fenêtre tStart à tStart + durée A]
    F --> G{Des passes à l'étape n ?}
    G -- Oui --> H[Phase B : positions d'arrivée de chaque joueur]
    H --> I[Créer un BallSegment flight de durée passDuration par passe]
    G -- Non --> J[Le porteur garde la balle : BallSegment carried]
    I --> K[Mettre à jour le porteur courant via possession.ts]
    J --> K
    K --> L[Ajouter pauseBetweenSteps puis étape suivante]
    L --> C
    C -- Plus d'étape --> M[Timeline complète avec duration totale]
```

### 8.8 Diagramme de séquence : lancer la lecture

```mermaid
sequenceDiagram
    actor Coach
    participant Ctrl as PlaybackControls
    participant PbStore as playbackStore
    participant PlayStore as playStore
    participant TL as timeline.ts
    participant Eng as engine (rAF)
    participant Board as Board (SVG)

    Coach->>Ctrl: clic sur Lecture
    Ctrl->>PbStore: start()
    PbStore->>PlayStore: getPlay()
    PlayStore-->>PbStore: Play
    PbStore->>TL: buildTimeline(play, options)
    TL-->>PbStore: Timeline
    alt timeline vide (incohérence dès l'étape 1, ou aucune action)
        PbStore-->>Coach: message, reste en édition
    end
    PbStore->>PbStore: état = playing (paused si prefers-reduced-motion), désactive l'édition
    Board->>Eng: registerFrameRenderer(rendu des jetons et de la balle)
    PbStore->>Eng: start(t, durée, vitesse)

    loop à chaque frame requestAnimationFrame
        Eng->>Eng: t = t + min(dt, 50 ms) x vitesse
        Eng->>Board: renderFrame(t)
        Board->>TL: sample(timeline, play, t)
        TL-->>Board: positions des joueurs + position de la balle
        Board->>Board: transform des jetons modifié dans le DOM (sans re-render React)
        Eng->>PbStore: étape / phase si elles changent, t toutes les 80 ms (curseur)
    end

    alt t atteint la durée totale
        Eng->>PbStore: onEnded()
        alt la timeline signale une incohérence (règle 24)
            PbStore-->>Coach: "Lecture interrompue avant l'étape n : ..."
            PbStore->>PbStore: état = idle (retour en édition)
        else
            PbStore->>PbStore: état = ended
            PbStore-->>Ctrl: affiche Rejouer
        end
    else le coach clique sur Pause
        Coach->>Ctrl: Pause
        Ctrl->>PbStore: pause()
        PbStore->>Eng: stop() en conservant t
    else le coach déplace le curseur
        Coach->>Ctrl: seek(t')
        Ctrl->>PbStore: seek(t')
        PbStore->>Eng: start(t') si en lecture, sinon stop()
        PbStore->>Board: renderFrame(t')
    end
```

### 8.9 Diagramme d'états : lecture

```mermaid
stateDiagram-v2
    [*] --> Edition
    Edition --> Playing : Lecture (timeline construite)
    Playing --> Paused : Pause
    Paused --> Playing : Reprendre
    Playing --> Ended : t atteint la durée totale
    Ended --> Playing : Rejouer (t remis à 0)
    Paused --> Paused : seek, étape précédente, étape suivante
    Playing --> Playing : changement de vitesse
    Playing --> Edition : Stop
    Paused --> Edition : Stop
    Ended --> Edition : Stop
    Playing --> Edition : erreur de cohérence (message affiché)
```

L'état `Edition` est celui de la section 8.4 (outils de dessin actifs). Dans tous les autres états, les outils de dessin sont **désactivés**.

### 8.10 Diagramme de séquence : enregistrer puis revoir un système

```mermaid
sequenceDiagram
    actor Coach
    participant UI as Toolbar / LibraryPanel
    participant Cmd as libraryCommands
    participant Dlg as dialogStore
    participant LibStore as libraryStore
    participant PlayStore as playStore
    participant Lib as library.ts
    participant Serial as serialization.ts
    participant LS as localStorage
    participant PbStore as playbackStore

    Coach->>UI: Enregistrer (ou Ctrl+S)
    UI->>Cmd: saveCurrent()
    alt système ouvert (openId = play.id)
        Cmd->>Lib: save(play, updatedAt rafraîchi), même id
    else ardoise jamais enregistrée
        Cmd->>Dlg: titre ? (obligatoire, redemandé s'il est vide)
        Dlg-->>Cmd: "Horns"
        Cmd->>Lib: save(copyAs(play, nouvel id, "Horns"))
    end
    Lib->>Serial: toJSON(play) (forme canonique)
    Lib->>LS: setItem(basket-board:play:id) puis index
    alt stockage plein
        LS-->>Cmd: StorageQuotaError
        Cmd-->>Coach: message clair, rien n'est marqué enregistré
    else
        Cmd->>PlayStore: setMeta(id, titre, dates) sur tout l'historique
        Cmd->>LibStore: markOpen(id, play) : baseline = contentKey, plus de point "modifié"
        Cmd-->>Coach: "« Horns » enregistré" (ou titre en double signalé)
    end

    Note over Coach,PbStore: Plus tard (autre session : le brouillon a été restauré au démarrage)

    Coach->>UI: Bibliothèque, tape "horns"
    UI->>LibStore: setQuery("horns")
    LibStore-->>UI: systèmes correspondants (titre, date, miniature recalculée)
    Coach->>UI: Revoir sur "Horns"
    UI->>Cmd: openSystem(id, review = true)

    alt modifications non enregistrées
        Cmd->>Dlg: enregistrer / abandonner / annuler
        Dlg-->>Cmd: choix (annuler : on s'arrête là)
    end

    Cmd->>Lib: get(id)
    Lib->>LS: getItem(basket-board:play:id)
    LS-->>Lib: JSON
    Lib->>Serial: fromJSON(json) avec migration si besoin
    alt JSON invalide ou version inconnue
        Serial-->>Lib: erreur
        Lib-->>UI: entrée signalée comme illisible (les autres restent utilisables)
    else JSON valide
        Serial-->>Lib: Play
        Lib-->>Cmd: Play
        Cmd->>PlayStore: load(play), historique vidé
        Cmd->>LibStore: markOpen(id, play)
        Cmd->>PbStore: start() : lecture seule, rien n'est réécrit
    end
```

### 8.11 Diagramme de séquence : partager un système par lien

```mermaid
sequenceDiagram
    actor Coach
    actor Assistant as Autre coach
    participant Cmd as shareCommands
    participant Share as share.ts
    participant Serial as serialization.ts
    participant Dlg as dialogStore
    participant Lib as libraryCommands

    Coach->>Cmd: Bibliothèque, Partager (lien)
    alt ardoise vide
        Cmd-->>Coach: message, rien à partager
    else
        Cmd->>Share: encodeShare(play)
        Share->>Serial: toJSON(play) (forme canonique)
        Share-->>Cmd: play=z.<deflate-raw en base64url>
        Cmd->>Dlg: lien en lecture seule : Copier / Envoyer… / Fermer
        Dlg-->>Coach: lien copié, ou feuille de partage du système (iPad)
    end

    Coach-->>Assistant: lien envoyé (message, mail...)
    Assistant->>Cmd: ouvre le lien (au lancement ou hashchange)
    Cmd->>Cmd: retire #play=... de l'adresse (replaceState)
    Cmd->>Share: decodeShare(payload)
    Share->>Serial: fromJSON (version, structure, invariants)
    alt lien abîmé, tronqué ou version inconnue
        Share-->>Cmd: erreur
        Cmd-->>Assistant: message clair, ardoise inchangée (règle 36)
    else valide
        Cmd->>Lib: confirmLeave() (règle 29 si modifications non enregistrées)
        Cmd->>Lib: loadIntoBoard(play, openId = null)
        Cmd-->>Assistant: « Titre » ouvert depuis un lien (pas encore enregistré, règle 37)
    end
```

### 8.12 Diagramme de séquence : installer un playbook prêt à l'emploi

```mermaid
sequenceDiagram
    actor Coach
    participant Tab as PlaybooksTab
    participant Cmd as presetCommands
    participant Presets as content/presets
    participant Build as builder.ts
    participant Domain as play.ts + rules.ts
    participant Lib as library.ts
    participant PbStore as playbooks.ts
    participant UI as libraryStore / uiStore

    Coach->>Tab: « Ajouter à mes playbooks »
    Tab->>Cmd: installPreset(slug)
    Cmd->>PbStore: get(preset-slug)
    alt le playbook existe déjà (règle 39)
        Cmd->>UI: notify « Déjà ajouté », rien n'est écrit
    else
        Cmd->>Presets: buildPresetPlays(preset, now)
        loop pour chaque système
            Presets->>Build: buildPlay(spec)
            Build->>Domain: addPlayer, setBallHolder, addAction (règles de la section 4)
            Domain-->>Build: Play valide, ou erreur (jamais en production : testé)
        end
        Presets-->>Cmd: Play[] avec notes
        loop pour chaque système absent de la bibliothèque (règle 38)
            Cmd->>Lib: save(play)
        end
        Cmd->>PbStore: save(playbook ordonné)
        alt stockage plein
            PbStore-->>Cmd: StorageQuotaError
            Cmd->>UI: message clair (quota)
        else
            Cmd->>UI: refresh, ouvre le playbook, notify « ajouté »
        end
    end
```

### 8.13 Diagramme de séquence : importer des playbooks (fichiers JSON)

```mermaid
sequenceDiagram
    actor Coach
    participant Tab as PlaybooksTab
    participant Cmd as playbookCommands
    participant File as importFile.ts
    participant Plan as playbook.ts (planImport)
    participant Lib as library.ts
    participant PbStore as playbooks.ts

    Coach->>Tab: « Importer JSON » (un ou plusieurs fichiers)
    loop pour chaque fichier
        Tab->>Cmd: importPlaybookFiles(files)
        Cmd->>File: parseImportFile(texte)
        File-->>Cmd: système, playbook (règle 42) ou erreur
        alt fichier invalide
            Cmd-->>Coach: message avec le nom du fichier, rien n'est écrit
        end
    end
    alt des fichiers de systèmes (règle 44)
        Cmd->>Coach: titre du nouveau playbook ?
        Coach-->>Cmd: titre (annuler : rien n'est écrit)
    end
    loop pour chaque playbook à créer
        Cmd->>Plan: planImport(systèmes, bibliothèque, newId)
        Plan-->>Cmd: systèmes à écrire + ids dans l'ordre (règle 43)
        Cmd->>Lib: save(chaque système à écrire)
        Cmd->>PbStore: save(playbook, nouvel id, ordre du fichier)
    end
    Cmd-->>Coach: « Playbook » importé : n système(s), ouvert dans l'onglet
```

---

## 9. Détails d'implémentation importants

### Tracé à main levée

- Échantillonner les points à chaque `pointermove`, ignorer ceux à moins de ~2 px du précédent.
- Au relâchement : **simplifier** (Ramer-Douglas-Peucker, tolérance paramétrable) puis **lisser**. Stocker le résultat en coordonnées normalisées.
- La flèche d'extrémité est orientée selon la tangente des derniers points, pas selon le dernier segment brut.
- Utiliser `setPointerCapture` pour ne pas perdre le tracé si le doigt sort du joueur.
- Désactiver `touch-action` par défaut sur le plateau (`touch-action: none`) pour éviter que le navigateur ne scrolle ou ne zoome pendant le dessin. Prévoir un geste ou un bouton dédié pour zoomer / déplacer la vue.

### Raccrochage des courbes et jetons fantômes

- Le premier point d'une courbe d'étape n est **toujours** la position du joueur à l'étape n - 1 (règle 10). `reanchorPaths` le recalcule après chaque opération qui déplace un joueur, ajoute, supprime ou renumérote une action. Les courbes restent donc reliées quand on bouge un joueur ou change un numéro.
- Un joueur qui a déjà bougé affiche un **jeton fantôme** (pointillés) à sa dernière position. Avec un outil de dessin, appuyer sur le jeton ou sur son fantôme démarre un tracé depuis cette dernière position.
- Pendant le dessin, les courbes existantes ne captent pas le pointeur (pour ne pas gêner l'appui sur un fantôme). On sélectionne une action par sa pastille, ou par sa courbe avec l'outil Sélection.
- Un geste plus court que `MIN_STROKE_LENGTH` (0,8 m) n'est pas un tracé : c'est un tap, qui sélectionne le joueur.
- Les points sont stockés arrondis à 1e-4 (coordonnées normalisées), ce qui garde le JSON compact.

### Numéros d'étape

- **« Même étape »** (interrupteur) : désactivé, chaque nouvelle action prend le numéro suivant (elles se jouent l'une après l'autre) ; activé, elle prend le numéro de la dernière action créée (elles se jouent en même temps). Il reste actif jusqu'à ce qu'on le coupe, et il est grisé quand une seule étape est affichée.
- Après une création, la nouvelle action est sélectionnée : le panneau latéral permet d'ajuster son étape (1 à maxStep + 1) ou de la supprimer.
- En cas de conflit (règle 5), l'action est placée à la première étape libre pour ce joueur et un message l'indique.
- La normalisation (règle 13) est **automatique** après chaque suppression ou renumérotation, et annulable par Ctrl+Z (décision 16).

### Vue par étape (mise en place)

Réglage d'affichage (`uiStore.stepView` : `'all' | 'none' | n`), absent du modèle, non mémorisé, remis à « Toutes » quand on charge une autre ardoise. La logique est pure (`domain/stepView.ts`). La barre « Afficher » est sous le terrain, en édition seulement, dès qu'il y a une action ; toucher un numéro dans la liste des étapes isole aussi cette étape.

- **Toutes** : comportement habituel.
- **Une étape n** : seules ses courbes et pastilles sont affichées. Chaque joueur apparaît **une seule fois**, là où il est au début de l'étape, en **jeton plein comme au début du système** (même s'il a déjà bougé : pas de pointillés), et la balle est chez le porteur du début de l'étape. Un joueur déjà déplacé se sélectionne et sert de départ à un tracé, mais ne se glisse pas (son placement initial est ailleurs). Les tracés et passes dessinés **vont dans l'étape n** et partent de ces positions. Si le joueur y a déjà une courbe (ou s'il y a déjà une passe), le geste est **refusé** avec un message : décaler l'action la ferait partir d'un autre endroit que celui dessiné.
- **+** : la prochaine étape, encore vide (n = dernière + 1), pour la préparer sans les courbes précédentes.
- **Aucune** : le placement seul (positions initiales, sans courbes ni fantômes). Elle active l'outil Sélection ; reprendre un outil de dessin revient à « Toutes ».
- Changer le numéro d'une action en vue d'une étape fait suivre l'affichage ; sélectionner une action masquée (liste, « À corriger ») affiche son étape.
- La **lecture**, les miniatures, le PDF et la vidéo ignorent ce réglage. L'export PNG montre toujours toutes les courbes, puis rétablit la vue.

### Sélection multiple

- La sélection d'actions (`uiStore.selectedActionIds`) reste **dans une seule étape** (`domain/selection.ts`) : toucher une action d'une autre étape recommence la sélection, avec un message.
- Au doigt : sélectionner une action, activer **« Sélection multiple »** dans le panneau, puis toucher les autres (pastille, courbe ou liste des étapes) ; toucher à nouveau retire. **« Toute l'étape »** les prend toutes. Au clavier : Maj / Ctrl / ⌘ + clic.
- Actions groupées : **changer d'étape** (`setActionsStep`) et **supprimer** (`removeActions`, aussi par Suppr). Chacune est **une seule opération** (un seul Ctrl+Z), normalisée une fois à la fin. Le changement est « tout ou rien » : un conflit (règles 5 et 17) ou une incohérence de possession refuse tout le groupe.

### Dribble

- Le trait ondulé est **calculé au rendu** à partir de `path` (oscillation perpendiculaire à la tangente). On ne stocke pas le zigzag. Le nombre de demi-ondes est entier et la fin de la courbe reste droite pour poser la flèche.
- Il n'y a pas d'outil Dribble (décision 19). `syncDribbles` (dans `play.ts`, appelé par chaque opération qui change la possession ou les étapes) requalifie chaque `move` / `dribble` selon le porteur au début de son étape. Supprimer la passe vers SG transforme donc son dribble suivant en simple déplacement, et Ctrl+Z le rétablit.

### Passe

- La ligne pointillée relie la position du porteur et celle du receveur **à l'étape de la passe** (règle 9 et 10). Si l'un des deux bouge pendant l'étape, utiliser les positions d'arrivée (`passEndpoints`). Elle est raccourcie du rayon des jetons aux deux bouts.
- Une passe est une ligne **droite** par défaut. La courbure manuelle n'est pas au MVP.
- Deux gestes (voir 8.3) : glisser du porteur au receveur, ou toucher l'un puis l'autre. Le joueur sous le doigt au relâchement est trouvé par `elementsFromPoint` (jeton ou fantôme).
- En cas de passe déjà présente à l'étape visée (règle 17), la passe est placée à l'étape suivante libre et un message l'indique.

### Écran

- La barre est dessinée à l'extrémité du `path`, perpendiculaire à la tangente finale, puis tournée de `barAngle` (règle 41, décision 27). `markers.screenBar` sert au plateau, aux miniatures, au PDF et à la vidéo.
- **Tourner la barre** : quand un écran seul est sélectionné, une **poignée ronde** apparaît au bout de la barre (`ScreenHandle`) ; on la fait glisser (pas de 5°, aperçu local, une seule entrée dans l'historique au relâchement). Le panneau de l'action propose aussi ↺ / ↻ 15° et « Perpendiculaire ».
- Le poseur reste à l'emplacement de son écran (règle 10, décision 17) : sa courbe suivante part de là.
- À la création, la cible est **devinée** : le joueur (hors poseur) le plus proche de l'extrémité au début de l'étape, à moins de 1,6 m. Le panneau de l'action permet de la changer ou de la retirer.
- Si `targetPlayerId` est défini, afficher un lien discret (pointillé fin) vers la cible.

### Balle et possession

- Le porteur initial se désigne depuis le panneau du joueur sélectionné (« Donner la balle »), réservé aux attaquants (règle 6).
- Le ballon plein est accroché au porteur initial. Un ballon **estompé** marque le porteur à la fin de l'ardoise (sur son fantôme s'il a bougé), pour savoir qui peut dribbler ou passer ensuite.
- `possession.ts` expose `holderAt(play, step)` (porteur après les passes des étapes <= step), `holderAtStart(play, step)` (porteur pendant la phase A), `finalHolder` et `possessionIssues(play)`. La chaîne part de `initialBallHolderId` puis applique les passes triées par étape.
- **Ajouter** ou **renuméroter** une action qui créerait une incohérence est refusé (`newPossessionIssue` compare l'ardoise avant et après). En revanche **supprimer** une passe ou un joueur, ou changer le porteur initial, reste possible : les actions devenues incohérentes ne sont pas supprimées en cascade, elles sont **signalées** (trait et pastille en couleur d'alerte, liste « À corriger » dans le panneau des étapes, message). Rien n'est ignoré silencieusement (règle 24).

### Lecture animée

- **Interpolation sur longueur d'arc** : pour chaque courbe, précalculer les longueurs cumulées (`arcLength.ts`). À l'instant `t` d'un segment, `u = (t - tStart) / (tEnd - tStart)`, on cherche la distance `u x longueurTotale` par recherche binaire dans `cumLengths`, puis on interpole linéairement entre les deux points voisins. C'est ce qui garantit une vitesse **constante** le long de la courbe malgré un échantillonnage irrégulier.
- **Easing** : léger ease-in-out (ex: `smoothstep`) sur `u`, activable. Désactivé par défaut pour garder une lecture lisible.
- **Horloge** : utiliser le timestamp fourni par `requestAnimationFrame`, pas `Date.now()`. Calculer `dt` entre deux frames et le plafonner (ex: 50 ms) pour éviter un saut quand l'onglet revient au premier plan.
- **Performance** : pendant la lecture, ne **pas** passer par le store React à chaque frame. Garder des `ref` vers les éléments SVG des jetons et de la balle et modifier leur `transform` directement dans la boucle. Le store de lecture ne notifie que les changements d'état (play, pause, fin) et un `t` rafraîchi à fréquence réduite pour le curseur.
- **Rendu des courbes pendant la lecture** : **uniquement les courbes (et pastilles) de l'étape en cours**, en pleine opacité ; les étapes jouées et à venir ne sont pas affichées (décision 13, revue après le MVP). Option « Courbes » pour tout masquer. La vidéo suit la même règle.
- **Étape précédente / suivante** : `seek` au début de la fenêtre de l'étape cible (`stepBounds`). "Étape précédente" revient d'abord au début de l'étape en cours si on y est depuis plus de 0,3 s (comme un lecteur multimédia).
- **Écrans** (règle 22) : pendant la phase A de l'étape en cours, la barre de l'écran est masquée ; elle apparaît quand la courbe du poseur est finie. Comme les étapes jouées disparaissent, deux précautions la rendent lisible, à l'écran comme dans la vidéo : le jeton plein du poseur étant posé dessus, la barre est **élargie** (`PLAYBACK_BAR_WIDTH` = 1,7 m au lieu de 0,9) pour dépasser de chaque côté ; et après une étape avec écran, l'étape suivante attend que la barre ait été visible au moins `screenHold` = 0,9 s (le vol d'une passe compte).
- **Incohérence** (règle 24) : `buildTimeline` s'arrête juste avant l'étape de la première incohérence de possession. La lecture joue les étapes valides puis s'interrompt avec un message et revient en édition. Si l'étape 1 est déjà incohérente, la lecture ne démarre pas.
- **Lecture seule** (règle 23) : outils, annuler / rétablir, terrain et "Effacer tout" désactivés ; panneau latéral `inert` ; seul Échap reste actif au clavier (il quitte la lecture). Les jetons fantômes et le ballon statique sont masqués, un ballon de lecture suit le porteur.
- **Contrôles** (`PlaybackControls`, sous le plateau) : en édition, Lecture et vitesse ; en lecture, retour au début, étape précédente, lecture / pause / rejouer, étape suivante, curseur de progression, "Étape n / N", vitesse (0,5x, 1x, 2x), bouton "Courbes" (décision 13) et "Quitter la lecture".
- **Chevauchement des jetons** : aucune détection de collision, c'est un schéma tactique, pas une simulation.
- **Accessibilité** : respecter `prefers-reduced-motion` : la lecture démarre en pause et le bouton principal devient « Avancer d'une étape », qui saute à la fin de l'étape suivante sans animation.
- **Aucune mutation** : l'état de lecture ne réécrit jamais `Player.start`. Quitter la lecture efface simplement les transformations appliquées aux jetons.

### Coordonnées et rendu du terrain
- Le `viewBox` du SVG est exprimé **en mètres** (demi-terrain 15 x 14, terrain complet 28 x 15, plus 1 m de marge). Le navigateur gère l'échelle en pixels, et `coords.ts` convertit normalisé <-> mètres. La conversion écran -> SVG passe par `getScreenCTM()`.
- Le tracé FIBA est défini une seule fois pour une moitié (repère largeur x profondeur, panier en haut). Le terrain complet pose deux moitiés avec des transformations SVG (quart de tour).
- Changer de terrain convertit les coordonnées : le demi-terrain est la moitié gauche du terrain complet (`full.x = half.y / 2`, `full.y = 1 - half.x`). Passer en demi-terrain ramène sur la ligne médiane ce qui est dans l'autre moitié, après confirmation.

### Placement des joueurs
- Deux gestes équivalents : glisser un poste de la palette sur le terrain, ou **toucher** un poste (il est "armé") puis toucher le terrain. Le second est plus fiable au doigt.
- Pendant le glisser d'un jeton, la position d'aperçu est un état **local** au jeton. Le store n'est écrit qu'au relâchement.
- Le choix d'affichage des joueurs (« Postes », « Numéros » ou « Croix », décision 2) est en tête de la palette. Il s'applique partout : terrain, miniatures, PDF et vidéo. En mode Numéros, le jeton garde son cercle et affiche 1 à 5 (`tokenText.positionNumber`, correspondance de la section 2). En modes Numéros et Croix, les postes de la palette suivent le même style, avec le poste écrit en petit dessous (il faut savoir quel poste on pose, règle 1) ; le nom accessible reste le poste.
- Supprimer un joueur (règle 12) supprime les actions dont il est l'acteur ou le receveur. Un écran qui le **ciblait** est conservé, seule la cible est retirée (elle est optionnelle, règle 11).

### Undo / redo

- Historique par **snapshots immuables** du `Play` (suffisant à cette échelle). Limiter la profondeur (ex: 100).

### Persistance

- `schemaVersion` obligatoire dans le JSON. Toute évolution du modèle ajoute une migration dans `serialization.ts`.
- Clé de stockage local préfixée (`basket-board:`).

### Bibliothèque de systèmes

- Disposition des clés :
  - `basket-board:index` : tableau de `PlaySummary` (`id`, `title`, `court`, `updatedAt`, `createdAt`), pour lister sans désérialiser chaque système.
  - `basket-board:play:<id>` : le `Play` complet sérialisé.
  - `basket-board:draft` : brouillon courant, sauvegardé automatiquement (debounce ~1 s) pour survivre à un rechargement. Le brouillon retient aussi l'`id` du système ouvert, s'il y en a un.
- L'index est **reconstructible** à partir des clés `basket-board:play:*` si il est absent ou corrompu.
- `library.ts` est une API pure côté appelant (`list`, `get`, `save`, `saveAs`, `duplicate`, `rename`, `remove`) au-dessus d'un adaptateur de stockage injectable, pour pouvoir passer à IndexedDB ou à une API serveur sans toucher au reste.
- Gérer l'erreur de quota (`QuotaExceededError`) avec un message clair, jamais d'échec silencieux.
- La miniature est **rendue à la volée** à partir du `Play` (même code de rendu du terrain, sans interaction). On ne stocke pas d'image.
- Tri par défaut : date de modification décroissante. Recherche insensible à la casse et aux accents sur le titre.
- **Forme canonique** : `toJSON` et `fromJSON` écrivent les champs toujours dans le même ordre. Un export puis un réimport redonnent le même texte, octet pour octet.
- **État "modifié"** (règle 29) : `contentKey(play)` (joueurs, actions, porteur et terrain, sans id, titre ni dates) est comparé à la `baseline` enregistrée. Une ardoise jamais enregistrée est "modifiée" dès qu'elle contient un joueur. La barre d'outils affiche le titre et un point orange.
- **Brouillon** : il retient aussi la `baseline`, pour retrouver l'état "modifié" après un rechargement. Il est écrit 1 s après la dernière modification, et immédiatement quand la page est masquée (`pagehide`, `visibilitychange`). La préférence d'affichage (postes / numéros / croix) est enregistrée à part (`basket-board:prefs`).
- **Enregistrer** met à jour le système ouvert ; sans système ouvert, on demande un titre (« Enregistrer sous », nouvel id). **Dupliquer** crée « Titre (copie) » sans changer l'ardoise ouverte. **Supprimer** le système ouvert laisse l'ardoise en place comme brouillon non enregistré.
- **Import JSON** : le fichier est validé (`fromJSON`), puis chargé comme brouillon **non enregistré** : il n'entre dans la bibliothèque qu'au prochain « Enregistrer », sous un nouvel id. **Export PNG** : copie du SVG avec les styles calculés recopiés en ligne, à 64 px par mètre, la sélection en cours retirée.
- Les confirmations à trois choix (enregistrer / abandonner / annuler) passent par `dialogStore` et `Dialog.tsx`, pas par `window.confirm`.
- Si le stockage du navigateur est indisponible, l'application fonctionne sans persistance (stockage en mémoire).

### Playbooks, PDF et vidéo (M6)

- **Playbooks** : clé `basket-board:playbook:<id>`, sans index (ils sont peu nombreux), un playbook illisible est ignoré. Onglet « Playbooks » de la bibliothèque : créer (titre obligatoire), ouvrir le détail, **revoir** un système en lecture animée directement depuis la liste (bouton ▶, même chemin que « Revoir » de l'onglet Systèmes : `openSystem(id, true)`, règles 29 et 30), ordonner avec ↑ / ↓ (cibles de 44 px, plus fiable au doigt qu'un glisser), retirer, ajouter des systèmes, renommer, supprimer, exporter en PDF. Supprimer un système appelle `prunePlays` sur chaque playbook (règle 33).
- **PDF** (décision 21) : `PrintView` est rendu dans un portail, invisible à l'écran. `exportCommands.print` l'affiche, attend deux frames, met le titre du playbook dans `document.title` (nom du fichier proposé), puis appelle `window.print()`. Le coach choisit « Enregistrer en PDF ». À `afterprint`, le document imprimable disparaît. Les styles sont dans `global.css` (`@media print`, A4 portrait, `print-color-adjust: exact`).
- **Une page par étape** (`domain/printPages.ts`, règle 35) : titre du système, « Étape n / N », terrain, description écrite de l'étape. Le terrain montre la **situation de l'étape**, comme la vue « une étape » du plateau : joueurs en jetons pleins à leur position du début de l'étape (pas de fantômes), balle chez le porteur de ce moment, seules les courbes de l'étape. L'explication (`notes`) est sur la **première page** du système, où le terrain est plus petit (135 mm au lieu de 190) pour qu'elle tienne : `tests/e2e/m6-playbook.spec.ts` vérifie qu'aucune page des playbooks prêts à l'emploi ne déborde. Un système illisible est sauté, avec un message.
- **Export PDF de l'ardoise courante** : même mécanisme (une page par étape), sans couverture.
- **Nom du fichier vidéo** : `<titre>_with_curves.mp4` (avec les courbes) ou `<titre>_without_curves.mp4` (`videoFileName`), pour distinguer les deux exports d'un même système.
- **Vidéo** (décision 22) : `canvasFrame.drawFrame` redessine la lecture sur un canvas 2D (mêmes formes, `Path2D` sur les chemins SVG, couleurs lues dans les variables CSS, titre et « Étape n / N » en haut). `video.recordVideo` capture le canvas (`captureStream`) avec `MediaRecorder`, **en temps réel**, avec 0,6 s de pose avant et 1,2 s après. Le format est MP4 si le navigateur le produit (Safari, iPad), sinon WebM. L'export est refusé si l'ardoise est vide ou a des actions « À corriger ». Avant d'enregistrer, une boîte propose **« Avec les courbes »** ou **« Sans les courbes »** (sans : ni courbes, ni pastilles, ni barres d'écran ; joueurs et balle seulement). Avec les courbes, un bandeau en bas de la vidéo donne la **légende des tracés** (`rendering/videoLegend.ts`) : uniquement les types **présents dans le système**, dessinés avec les mêmes marqueurs que le plateau ; il est absent sans les courbes. La boîte propose aussi, si le système a des notes d'étape, la case **« Ajouter les notes des étapes »** : un panneau blanc à droite du terrain (`NOTE_PANEL_WIDTH` = 6 m, la vidéo s'élargit d'autant) montre la note de l'étape en cours ; indépendant des courbes. Une fenêtre montre la progression et permet d'annuler.

### Notes et playbooks prêts à l'emploi

- Le builder décrit un système en **mètres** sur le demi-terrain (x de 0 à 15, y de 0 à 14 depuis la ligne de fond, panier en (7,5 ; 1,575)), puis convertit en coordonnées normalisées et lisse les courbes avec `stroke.smooth` comme un tracé à main levée. Il passe par les opérations du domaine : le type `move` / `dribble` est déduit (règle 7), les courbes sont raccrochées (règle 10).
- Il y a **un playbook prêt à l'emploi par poste** (G, SG, F, PF, C), qui montre ce que fait ce poste **sans le ballon** dans différentes situations (coupes, écrans posés ou utilisés, spacing sur un drive, lectures contre le déni ou l'aide). Chaque preset porte un champ `focus` : le poste étudié, qui agit dans chaque système sans jamais dribbler.
- Les défenseurs sont placés (`spots.guarded` : à 1,2 m de leur joueur, côté panier, avec des exceptions pour le déni, l'aide ou la poursuite) mais ne bougent que lorsque leur réaction est le sujet (ex : duck-in). Leur place de départ fait partie de la lecture, décrite dans les notes.
- `tests/unit/presets.test.ts` vérifie, pour chaque preset : règles métier, possession, lecture complète sans interruption, jetons non superposés au départ et à la fin de chaque étape, jetons sur le terrain, **passes et courses dégagées** (aucun autre joueur à moins de 0,9 m d'une passe ou d'une course, hors cible de l'écran), notes complètes (Situation, Lecture, Déplacement du N, À éviter), aller-retour JSON, absence de tiret cadratin, un playbook par poste.
- Pour ajouter un preset : un fichier de `PlaySpec` dans `content/presets/`, une entrée dans `PRESET_PLAYBOOKS`. Les textes sont en français, sans tiret cadratin.

### PWA et partage (M7)

- **Lien de partage** (règles 36 et 37, décision 23) : `share.encodeShare` compresse le JSON canonique avec `CompressionStream('deflate-raw')` et l'écrit en base64url dans le fragment `#play=z.<données>` (`j.` = JSON non compressé, si le navigateur n'a pas `CompressionStream`). Le fragment n'est jamais envoyé au serveur. Un système courant tient en 1 à 3 Ko ; au-delà de 8 000 caractères, la boîte de partage prévient que certaines messageries coupent les liens longs (repli : fichier JSON).
- **Partager** (onglet Systèmes) : boîte avec le lien en lecture seule, « Copier le lien » (presse-papiers) et « Envoyer… » (`navigator.share`, feuille de partage de l'iPad) quand il existe. Fermer la feuille de partage n'est pas une erreur.
- **Ouvrir un lien** : `main.tsx` appelle `openSharedLink()` après le premier rendu, et à chaque `hashchange` (lien collé dans un onglet déjà ouvert). Le lien est consommé avant le décodage.
- **Service worker** (décision 24) : `scripts/vite-pwa.ts` (plugin Vite, build seulement) écrit `dist/sw.js` à partir de `src/pwa/sw-template.js`, avec la liste des fichiers produits et de `public/`, et une version = hash de leur contenu. Un cache unique `basket-board-<version>` : tout est mis en cache à l'installation (`skipWaiting`, `clients.claim`, anciens caches supprimés). Page : réseau d'abord (dernière version), cache si pas de réseau ou pas de réponse en 3 s. Fichiers : cache d'abord (`ignoreVary`, les scripts `crossorigin` envoient un en-tête `Origin`). Pas de service worker en `npm run dev`.
- **Mise à jour** : une page déjà contrôlée qui change de service worker affiche « Nouvelle version installée : elle sera utilisée au prochain lancement ».
- **Installation** : manifeste `public/manifest.webmanifest` (`display: standalone`, icônes 192 / 512 / maskable, `apple-touch-icon` pour l'iPad). Le bouton « Installer » de la barre d'outils apparaît quand le navigateur le propose (`beforeinstallprompt` : Chrome, Edge, Android) ; sur Safari iPad / iPhone hors écran d'accueil, il explique le geste « Partager → Sur l'écran d'accueil ».
- **Hors ligne** : témoin « Hors ligne » dans la barre d'outils (`online` / `offline`). Bibliothèque, brouillon, playbooks, lecture, exports PNG / JSON / PDF / vidéo et ouverture d'un lien fonctionnent sans réseau.
- **Stockage durable** : au premier enregistrement d'un système, `navigator.storage.persist()` est demandé une fois, pour que le navigateur ne vide pas la bibliothèque quand il manque de place.
- `base: './'` dans `vite.config.ts` : l'application et son service worker fonctionnent aussi dans un sous-dossier.

### Tutoriel de premier lancement

- `content/tutorial.ts` liste les étapes. Chacune éclaire des éléments (`lit` : attributs `data-tour`), peut en laisser certains **utilisables** (`interactive`), déclare son **ardoise** (`board` : `practice` ou `example`), peut poser sa bulle **dans** le terrain (`dock`), afficher un **repère** (`guide`) et demander un **geste** (`task`). Neuf étapes : bienvenue, **placer** le G, **dessiner** un déplacement, « Même étape », **étapes** (cliquer sur « Voir »), **lecture** (cliquer sur « Lecture »), enregistrer, bibliothèque, bouton « ? ». Textes en « vous ».
- **Étapes bloquantes** : « Suivant » (et la flèche droite) restent refusés tant que le geste n'est pas fait ; la bulle dit où l'on en est (« en attente », « presque », « bien joué »). « Passer » ferme toujours le tutoriel. **Placer** et **dessiner** se jugent sur l'ardoise d'entraînement, **avec tolérance** (`content/tutorialTasks.ts`, pur, testé) : le G (attaque) à moins de 3 m du cercle repère ; un déplacement du G d'au moins 1,5 m qui arrive à moins de 3,5 m de la cible. **Voir une étape** et **lancer la lecture** sont des événements retenus une fois faits.
- **Deux ardoises** : le tutoriel met l'ardoise du coach de côté (historique, système ouvert, état « modifié », panneaux). Les étapes « placer », « dessiner » et « Même étape » se font sur une **ardoise d'entraînement** (vide, demi-terrain) ; elle est gardée quand on passe à « Exemple Tuto » (`content/tutorialExample.ts`, construit avec le builder des presets) pour les étapes et la lecture, et **revient** si l'on recule. `closeTutorial` rétablit l'ardoise du coach. Le brouillon automatique ne s'écrit pas pendant le tutoriel.
- `Tutorial.tsx` : un voile (`.dim`, opacité 0,5, sans noircir) **découpé par `clip-path`** là où la page reste éclairée, un cadre orange par zone, et un second calque (`.block`) découpé là où la page reste **utilisable** ; ailleurs il capte les clics, l'ardoise derrière est figée. Les zones qui se touchent sont réunies (`mergeBoxes`, la découpe est « pair-impair »). La bulle (`rendering/bubble.ts`, pur : à côté de l'élément, ou `dockBubble` dans un coin du terrain) reste dans l'écran ; posée sur le terrain, elle laisse passer les clics sauf sur ses boutons. Clavier : flèches, Échap (passer), Tab reste dans la bulle ; les raccourcis de l'ardoise sont coupés.
- **Repères** : un cercle « G ici » (étape « placer »), une flèche pointillée du G vers « Jusqu'ici » (étape « dessiner »), dessinés en pixels à partir du SVG du plateau (`getScreenCTM`).
- **L'étape « Lisez le schéma »** éclaire le terrain et la colonne des étapes, où s'affiche la note de l'étape en cours ; seule la barre de lecture répond, la bulle est dans le coin bas gauche du terrain. La lecture s'arrête au changement d'étape et à la fermeture ; chaque changement d'étape remet l'affichage « Toutes les courbes » et l'outil Sélection (sauf « dessiner », où le coach choisit son outil).
- Premier lancement = `isFirstLaunch` : le stockage ne contient rien d'autre que l'index (un coach qui avait déjà des données ne le voit pas). Pas d'ouverture automatique sur un lien de partage (`#play=`). « Passer » ou « Terminer » écrit `basket-board:tutorial` : il ne revient pas. Le bouton « ? » (en haut à droite de l'en-tête) le relance.
- Tests e2e : `playwright.config.ts` pose `basket-board:tutorial` dans le stockage de chaque test ; `tests/e2e/tutorial.spec.ts` repart d'un appareil vierge et accomplit les gestes (`helpers.advanceTutorial`).

### Fichiers JSON et playbooks

- La bibliothèque explique à quoi servent les JSON : un bloc dépliable dans l'onglet Systèmes (sauvegarde complète, copie hors de l'appareil, envoi à un autre coach, restauration ; le PDF, l'image et la vidéo ne se rouvrent pas) et un autre dans l'onglet Playbooks.
- **Export** d'un playbook : boutons « JSON » et « PDF » sur chaque playbook et dans son détail. Le JSON (`playbookBundleToJSON`) est le fichier de la règle 42, nommé d'après le titre.
- **Import** (onglet Playbooks, « Importer JSON », sélection multiple) : `persistence/importFile.parseImportFile` distingue système et playbook par le champ `format` ; `domain/playbook.planImport` applique la règle 43 ; `playbookCommands.importPlaybookFiles` écrit systèmes puis playbook. Un fichier invalide est signalé par son nom et rien n'est écrit.

### Interface : en-tête et bibliothèque

- Trois zones : **joueurs et sélection à gauche**, terrain au centre, **étapes à droite**. Les colonnes sont **étroites** pour laisser la place au terrain (gauche 204 px, postes sur trois par ligne, panneau de sélection compact). La colonne des étapes n'a **pas de fond** : ses cartes translucides sont posées sur le fond du terrain. Quand un joueur ou une action est sélectionné, la colonne de gauche défile jusqu'à son panneau.
- **Tablette** (`(pointer: coarse), (max-width: 1100px)`, `useMediaQuery`), en paysage comme en portrait : le terrain prend toute la largeur et chaque colonne s'ouvre par un **onglet** au bord du terrain (`PanelTab` : « Joueurs » à gauche, « Étapes » à droite). Un panneau ouvert **pousse** le terrain sans le recouvrir (on peut y glisser un joueur). État dans `uiStore.panels` : « Joueurs » est ouvert quand l'ardoise est vide (démarrage, nouvelle ardoise, « Effacer tout »). Rien ne s'ouvre tout seul pendant le dessin ; l'onglet de gauche devient « **Réglages** » avec un point orange quand une sélection attend.
- **Messages** (`Toast`) : sous l'en-tête et transparents au toucher (`pointer-events: none`), pour ne jamais bloquer un bouton ; ils disparaissent seuls après 3,5 s.
- La liste des étapes **montre qu'on peut cliquer** : phrase d'aide, une carte par étape avec un en-tête « Étape n · Voir » (« Tout » quand elle est affichée seule), et chaque action en bouton pleine largeur avec son type et un chevron.
- Nom de l'application affiché : **Basket Board** (en-tête, titre d'onglet, nom de l'application installée).
- **Direction artistique « bleu roi »** : barre bleu roi, action principale orange ballon (texte encre), terrain érable sur fond gris clair neutre, attaque bleu vif, défense en anneau rouge. Police Archivo (paquet `@fontsource-variable/archivo`, embarquée : elle marche hors ligne), un seul rayon (`--radius`, 6 px) et des ombres communes (`--shadow-soft`, `--shadow-float`). Toutes les couleurs passent par les variables de `global.css` : pas de valeur isolée dans un module. Le logo est un symbole seul (ballon à la craie), jamais le nom de l'application. Les icônes sont dessinées (`Icon.tsx`), pas des caractères Unicode. L'étape affichée seule prend la teinte de la barre (`--chrome-tint`).
- En-tête sur **deux lignes**. En haut, tout aligné à gauche : l'application, « Hors ligne » / « Installer », les actions **Bibliothèque** et **Enregistrer**, puis le titre du système (point orange si modifié). En dessous : outils, « Même étape », annuler / rétablir, puis à droite le terrain et « Effacer tout ».
- **Un style par famille**, pour ne pas les confondre : bouton d'action (contour, ou fond orange pour l'action principale), outil de dessin (réglette avec pastille claire et icône), mode activable (interrupteur), réglage du terrain (onglets soulignés), action destructive (texte rouge discret). Même logique dans la bibliothèque : onglets soulignés, boutons compacts, formats d'export accolés sous « Exporter », **« Importer JSON » mis en évidence** (bouton orange clair avec icône), actions secondaires en texte.
- Sous 960 px de large, les icônes des outils et le libellé « Effacer tout » sont masqués (l'icône corbeille et le nom accessible restent).

```ts
export interface PlaySummary {
  id: string;
  title: string;
  court: Play['court'];
  createdAt: string;
  updatedAt: string;
}
```

---

## 10. Accessibilité, ergonomie, performance

- Cibles tactiles >= 44 px pour les jetons de joueurs et boutons. Les boutons de l'interface sont **compacts à l'écran** (28 à 32 px de haut) : la classe globale `.tap` étend leur zone touchable à 44 x 44 px. Il faut garder la place autour (14 px entre deux lignes de boutons, largeur visible d'au moins 44 px pour des boutons accolés). `tests/e2e/touch-targets.spec.ts` le vérifie en paysage et en portrait.
- Contraste suffisant entre équipes, ne pas reposer **uniquement** sur la couleur : les initiales de poste et le style de bordure doivent aussi distinguer les équipes. Exception assumée : l'affichage "Croix" (décision 2), choisi explicitement par le coach, ne distingue les équipes que par la couleur. Ce n'est jamais l'affichage par défaut, et le nom accessible de chaque jeton garde l'équipe et le poste.
- Raccourcis clavier sur desktop : `Ctrl+Z`, `Ctrl+Shift+Z`, `Ctrl+S` (enregistrer), `Suppr`, `Échap`.
- Interface utilisable en paysage et en portrait sur tablette.
- Viser 60 fps pendant le tracé, aucun re-rendu global du plateau à chaque `pointermove` (isoler l'aperçu du tracé en cours).

---

## 11. Conventions de code

- TypeScript `strict: true`, pas de `any` sans commentaire justifié.
- Fonctions du domaine **pures**, sans effet de bord, faciles à tester.
- Noms de code en **anglais** (`Player`, `commitAction`), texte d'interface en **français** via i18n (pas de chaîne en dur dans les composants).
- Un composant par fichier, composants courts, pas de logique métier dedans.
- Commits suivant **Conventional Commits** (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`).
- Toute règle de la section 4 doit avoir **au moins un test unitaire**, y compris les règles de lecture (15 à 24). Tests clés pour `timeline.ts` : durée totale, étapes partagées synchronisées, vitesse constante sur longueur d'arc, position finale égale au dernier point de la courbe, changement de porteur après une passe, `sample` pur (même `t`, même résultat).

### Commandes (à ajuster si la config change)

```bash
npm install          # installation
npm run dev          # serveur de dev Vite
npm run build        # build de production
npm run test         # tests unitaires (Vitest)
npm run test:e2e     # tests E2E (Playwright, projets "desktop" et "tablette" tactile ; un build de production est servi sur le port 5200 pour les tests hors ligne)
npm run typecheck    # vérification TypeScript
npm run lint         # ESLint
npm run format       # Prettier
```

### Mise en ligne

- Dépôt public `Sidy13/basket-board`. Chaque push sur `main` lance `.github/workflows/deploy.yml` (lint, tests unitaires, build) puis publie `dist/` sur GitHub Pages : https://sidy13.github.io/basket-board/
- HTTPS obligatoire pour le service worker, l'installation et le presse-papiers (M7). `base: './'` permet de servir l'application dans le sous-dossier `/basket-board/`.
- Les appareils déjà équipés reçoivent la nouvelle version au lancement suivant (message « Nouvelle version installée »).

---

## 12. Décisions ouvertes (à trancher avant ou pendant M1)

| # | Question | Option par défaut |
|---|---|---|
| 1 | Orientation du demi-terrain : panier en haut ou en bas ? | Panier en haut |
| 2 | Style défense : cercles colorés ou symbole X ? | **Tranché** : cercles avec initiales par défaut ; options d'affichage (réglage d'interface, hors modèle, mémorisé dans `basket-board:prefs`) : "Numéros" (cercles avec 1 à 5) et "Croix" où **tous** les joueurs sont des croix, bleues en attaque et rouges en défense |
| 3 | Un défenseur est-il rattaché à un attaquant (marquage) ? | Non au MVP, deux équipes indépendantes |
| 4 | Un joueur peut-il avoir plusieurs actions de même type à des étapes différentes ? | Oui |
| 5 | La passe peut-elle être courbe ? | Non au MVP |
| 6 | Un joueur peut-il se déplacer **et** poser un écran à la même étape ? | Non |
| 7 | CSS Modules ou Tailwind ? | CSS Modules |
| 8 | Terrain NBA en plus de FIBA ? | Plus tard |
| 9 | Dans une étape, les joueurs arrivent-ils **tous en même temps** (synchronisé) ou chacun à vitesse constante identique (une courbe courte finit plus tôt) ? | **Tranché (M4)** : synchronisé |
| 10 | La passe a-t-elle lieu après les déplacements de l'étape (phase B) ou pendant ? | **Tranché (M4)** : après (phase B) |
| 11 | La lecture revient-elle aux positions initiales à la fin, ou reste-t-elle sur la position finale ? | **Tranché (M4)** : reste sur la position finale, bouton Rejouer |
| 12 | Vitesse de base uniforme ou différente pour dribble et déplacement sans balle ? | **Tranché (M4)** : uniforme au MVP (5 m/s) |
| 13 | Afficher les courbes pendant la lecture (estompées) ou les masquer ? | **Revu (après M7)** : seulement les courbes de l'étape en cours (en M4 : jouées estompées et à venir en pointillé) ; bouton "Courbes" pour masquer |
| 14 | Bibliothèque : enregistrement automatique de chaque système ou explicite ? | **Tranché (M5)** : brouillon auto, entrée dans la bibliothèque par enregistrement explicite |
| 15 | Stockage de la bibliothèque : localStorage ou IndexedDB ? | **Tranché (M5)** : localStorage derrière un adaptateur `KeyValueStorage` (IndexedDB si la taille pose problème) |
| 16 | Normalisation des étapes (règle 13) : proposée ou automatique ? | **Tranché** : automatique, annulable par Ctrl+Z |
| 17 | La courbe d'un écran déplace-t-elle le poseur pour la suite ? | **Tranché** : oui, le poseur reste à l'emplacement de l'écran (règle 10) |
| 18 | Supprimer un joueur ciblé par un écran : supprimer l'écran ou retirer la cible ? | **Tranché** : l'écran est gardé, seule la cible est retirée |
| 19 | Outil Dribble séparé ou dribble déduit ? | **Tranché** : pas d'outil Dribble ; un déplacement du porteur est un dribble, recalculé après chaque modification (règle 7) |
| 20 | Playbook : catégories (dossiers) ou listes ordonnées ? | **Tranché (M6)** : listes ordonnées de systèmes, un système peut être dans plusieurs playbooks (règles 32 à 35) |
| 21 | Export PDF : impression du navigateur ou bibliothèque (jsPDF) ? | **Tranché (M6)** : impression du navigateur (« Enregistrer en PDF »), aucune dépendance, rendu vectoriel |
| 22 | Export de la lecture : vidéo, GIF ou les deux ? | **Tranché (M6)** : vidéo par `MediaRecorder` (MP4 ou WebM selon le navigateur), aucune dépendance |
| 23 | Lien de partage : système stocké sur un serveur, ou contenu dans l'adresse ? | **Tranché (M7)** : contenu dans le fragment de l'adresse (compressé), pas de backend ni de compte ; le lien est une copie figée, pas un système synchronisé |
| 24 | Hors ligne : `vite-plugin-pwa` (Workbox) ou service worker maison ? | **Tranché (M7)** : service worker maison (~80 lignes) généré par un petit plugin Vite, aucune dépendance |
| 25 | Où écrire l'explication d'un système ? | **Tranché** : champ optionnel `notes` du `Play` (schéma inchangé, version 1, champ absent = sans notes). Pas d'éditeur au MVP : alimenté par les presets et l'import JSON |
| 26 | Playbooks prêts à l'emploi : installés au démarrage, ou à la demande ? | **Tranché** : à la demande, ids stables, sans écraser le travail du coach (règles 38 et 39) |
| 27 | Barre d'écran : toujours perpendiculaire, ou orientable ? | **Tranché** : orientable par le coach, perpendiculaire par défaut ; champ optionnel `barAngle` relatif à la perpendiculaire (schéma inchangé, version 1, champ absent = 0) |

| 28 | Tutoriel : où s'arrête-t-il, et que montre-t-il ? | **Tranché** : au premier lancement seulement, sur un appareil vierge (ni brouillon, ni système, ni lien de partage) ; ensuite le bouton « ? ». **Interactif** : le coach place un joueur et dessine un déplacement sur une ardoise d'entraînement (tolérant, bloquant), puis voit « Exemple Tuto » (construit en code, hors bibliothèque et hors brouillon) pour les étapes et la lecture ; son ardoise, historique compris, revient à la fermeture |
| 29 | Export de playbook : quels formats ? | **Tranché** : JSON (le playbook et tous ses systèmes, règle 42) et PDF (une page par étape). Pas de PNG ni de vidéo d'un playbook entier : ce serait des dizaines de fichiers séparés |

| 30 | Tir : action avec ou sans tracé ? où va-t-il ? | **Tranché** : action sans tracé (`shot`), toujours vers le panier ; remplace la passe dans la phase B (une action de balle par étape). Flèche épaisse et creuse. Le code d'erreur `PASS_CONFLICT` est gardé pour « passe ou tir déjà présent » |
| 31 | Notes par étape : où les stocker ? | **Tranché** : liste `stepNotes` du `Play` (schéma inchangé, version 1, champ absent = sans notes), pas de champ sur les actions : une étape sans note n'a rien à écrire, et la renumérotation (règle 13) se fait au même endroit |

Si une de ces décisions bloque un développement, **demande** au lieu de choisir silencieusement.

---

## 13. Roadmap par jalons

| Jalon | Contenu | Critère de réussite |
|---|---|---|
| **M1 : Terrain et joueurs** | Projet Vite + TS, tracé du terrain FIBA (demi / complet), palette, placement et déplacement de joueurs, 2 équipes | On place 5 + 5 joueurs avec les bonnes initiales, sans chevauchement de poste dans une équipe |
| **M2 : Tracés numérotés** | Dessin à main levée, lissage, outil déplacement, pastilles d'étape, étapes partagées, undo / redo | Deux courbes de joueurs différents partagent le numéro 2, une troisième est numérotée 3 |
| **M3 : Balle, passes, écrans, dribble** | Porteur initial, passes avec possession, dribble ondulé, écrans avec barre | Une séquence passe + écran + dribble est lisible et cohérente |
| **M4 : Lecture animée** | `timeline.ts`, `arcLength.ts`, moteur rAF, contrôles (lecture, pause, curseur, vitesse, étape +/-), balle qui suit le porteur et vole pendant les passes | Une ardoise de 4 étapes se rejoue : les jetons suivent exactement leurs courbes, les actions d'une même étape arrivent ensemble, la balle change de porteur à la bonne étape |
| **M5 : Persistance, bibliothèque et export** | Brouillon auto, bibliothèque de systèmes (enregistrer, lister, rechercher, rouvrir, revoir, dupliquer, renommer, supprimer), JSON import / export, PNG | Trois systèmes enregistrés survivent à un rechargement de la page, chacun se rouvre à l'identique et se rejoue de la même façon ; une ardoise exportée puis réimportée est identique |
| **M6 : Playbook, PDF et export vidéo / GIF** | Plusieurs ardoises, export PDF, export de la lecture | Un playbook de 10 ardoises s'exporte en un PDF |
| **M7 : PWA et partage** | Hors ligne, installation, lien de partage | Utilisable sans réseau sur tablette |

---

## 14. Façon de travailler avec Claude Code sur ce projet

1. **Lis ce fichier** puis annonce en une phrase ce que tu vas faire.
2. **Travaille par petits incréments** (un jalon, puis un sous-jalon). Ne démarre pas M3 tant que M2 n'est pas validé.
3. **Écris les tests du domaine en premier** pour toute règle de la section 4.
4. **Ne modifie pas le modèle de données** (section 7) sans mettre à jour ce fichier **et** `serialization.ts` (avec migration).
5. **Mets à jour les diagrammes** de ce fichier quand le comportement change, en particulier le diagramme de séquence (8.1) et le diagramme de classes (7.3).
6. Si une demande contredit une règle de la section 4 ou une décision de la section 12, **signale la contradiction** avant d'implémenter.
7. Ne rajoute pas de dépendance lourde sans la justifier.
8. Après chaque changement : `npm run lint && npm run test`. Vérifie le rendu **au doigt / stylet** (ou en émulation tactile) pour tout ce qui touche au dessin.

### Définition de "terminé" pour une fonctionnalité

- Les règles métier concernées sont testées.
- Le comportement tactile est vérifié.
- Les diagrammes de ce fichier sont à jour.
- Lint et tests passent.
