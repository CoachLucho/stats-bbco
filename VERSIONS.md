# Versions de l'appli Stats BBCO

Le numéro de cette liste est celui affiché en bas de l'appli. Les deux premiers chiffres sont choisis par l'entraîneur ; chaque modification ajoute 1 au dernier. La v1.3.0 est la première version avec la gestion des accès.

Le message de chaque commit (« Commits » sur GitHub) commence par ce numéro. Format du message : « vX.Y.Z · description » (le numéro, un point médian, puis le changement en quelques mots). Exception : les commits des v1.3.0 à v1.3.3 ont été publiés sous les numéros v1.2.8 à v1.2.11, avant la renumérotation du 18/12/2026 ; le tableau donne leur numéro actuel.

| Version | Date | Changement | Commit |
|---|---|---|---|
| v1.4.19 | 23/12/2026 | lisibilité : mode sombre (textes rouges, verts, bleus et orange éclaircis, étiquettes jaunes et vertes des événements de nouveau lisibles, séance d'entraînement ouverte, pastilles) ; gris trop pâles foncés en mode clair et contour de focus rouge foncé ; au téléphone, plus aucun texte sous 11 px, titres de colonnes à 12 px, boutons plus faciles à toucher ; clavier (lignes cliquables, tri des colonnes) et noms des boutons « × », « ↑ », « ↓ », « ＋ » ; « PB » partout (NM3 aussi), « Quart-temps », « N » pour un match ou un quart-temps à égalité, bouton « Mode sombre / Mode clair », aides des tableaux Défense ; exemples sans prénoms | voir commit |
| v1.4.18 | 23/12/2026 | calculs corrigés : vidéo partielle (rendements, pour 100 possessions et fautes par possession sur les quart-temps filmés, score officiel inchangé) ; ligne Équipe des joueurs et de l'image de match = stats de l'équipe (même couleur d'objectif que la Synthèse) ; objectifs en % de la saison sur les totaux ; BG / PB de la saison sur les matchs où les deux sont connus ; RO % avec les derniers lancers francs ratés (plus jamais au-dessus de 100 %) ; RD % et RO % de la saison sur les totaux ; part du jeu rapide sur les mêmes matchs ; match à 0 possession sans effet sur le rendement ; image d'un match sans vidéo : « – » au lieu de « null », pas de pastille sur un objectif inconnu ; images : rendements, PB/poss et BG/PB à 2 décimales avec une virgule ; écart à sa moyenne : 3 autres matchs minimum, assez de tirs pour les %, minutes non validées acceptées, seuil sans arrondi ; cœur de perf : 74,96 % n'est plus « 75 % · pile » ; moyennes par match joué : nombre de matchs affiché quand une stat manque, joueur resté sur le banc pas compté ; NM3 : saison choisie dans le menu Saison, temps de jeu arrondi à la seconde, meilleur cinq / meilleur play selon les seuils de la légende, temps de jeu de la feuille hors 190-210 min dans « À traiter » (compter / ne pas compter, choix gardé à la réimportation) | `197e93d` |
| v1.4.17 | 23/12/2026 | sécurité : chiffres lus dans la base contrôlés (un texte glissé à la place d'un score ou d'une stat n'est plus affiché comme du code) ; lignes de match ouvertes sans code dans la page ; « Annuler » du journal limité aux champs que la personne a le droit de modifier ; demandes d'accès et journal mal formés sans effet sur la page Accès ; tags, plays et thèmes nommés « constructor » ou « __proto__ » sans effet ; bouton « Importer » d'une ligne de la liste NM3 de nouveau actif ; journal lu seulement sur l'onglet Journal (300 dernières lignes) et ne garde plus que les champs modifiés ; déconnexion : sélection de joueurs effacée, message si les données de l'appareil ne peuvent pas être effacées (appli ouverte ailleurs) ; « Oublier mon adresse sur cet appareil » sur l'écran de connexion ; nouvelles règles Firestore (à coller dans la console)  ; propriétaire reconnu par l'identifiant de son compte (son adresse e-mail n'est plus dans le code public)| `9ddd82a` |
| v1.4.16 | 23/12/2026 | U13M Espoir : scores officiels du TIC lus dans tic.json (scores et départements seulement) ; rang de poule et adversaires suivants trouvés seuls ; victoires et défaites dans les poules ; la saisie à la main reste prioritaire | `325c1c7` |
| v1.4.15 | 23/12/2026 | U13M Espoir : taille affichée sous le club de chaque joueur, et case « Taille » dans la fiche | `a883592` |
| v1.4.14 | 22/12/2026 | U13M Espoir : programme du TIC zone Nord (28 au 30 décembre) ; matchs du lundi déjà en place, matchs suivants affichés selon le rang de poule et les scores ; page TIC avec les chemins possibles et les poules | `c849a01` |
| v1.4.13 | 22/12/2026 | nouvelle équipe U13M Espoir à la charte Oise Basketball (Matchs, Joueurs, TIC ; stats à venir ; police libre Barlow) ; tâche « Pertes avec plusieurs types » dans À traiter ; moyennes d'un joueur centrées ; page À traiter mieux rangée au téléphone | `37cbab9` |
| v1.4.12 | 22/12/2026 | téléphone : grands tableaux (cinq, plays, joueurs NM3, formes de jeu) en 3 vues sans glisser ; Importer, abréviations, événements et effectif NM3, phases, motifs, tags, logos, accès, pertes, comparer et moyennes remis en page ; cœur de perf en double retiré ; progression de la phase 1 vs la saison précédente ; explications dans un « ? » | `2bf678a` |
| v1.4.11 | 21/12/2026 | Bilans de la phase 1 : flèches par rapport à toute la saison précédente (joueurs qui ont des données cette saison-là, et l'équipe) ; flèches de l'équipe sur toutes les fiches joueurs | `d46a57c` |
| v1.4.10 | 21/12/2026 | mise à jour fiable : chaque fichier de la nouvelle version est téléchargé avec son numéro de version (le cache de GitHub Pages ne peut plus renvoyer un ancien app.js ou cards.js avec le nouveau index.html) | `d0cfd53` |
| v1.4.9 | 21/12/2026 | Bilans d'une phase : petites flèches vertes / rouges sur chaque stat (amélioration / régression par rapport à la phase précédente) et petite légende (fiche joueur : à côté du logo de la Ligue, décalé à droite) ; rien sur la phase 1 ni sur Toute la saison | `35c4932` |
| v1.4.8 | 21/12/2026 | « Images sans ZIP » : choix entre toutes les fiches, les fiches stats avec photo ou les fiches balles perdues (les paquets de 10 sont retirés) | `14d8235` |
| v1.4.7 | 21/12/2026 | Bilans et visuels de match : « Partager tout » devient « Images sans ZIP » (toutes les images en JPEG, en un envoi ou par paquets de 10 ; téléchargement image par image sur ordinateur) | `1d060b4` |
| v1.4.6 | 21/12/2026 | tag « Fautes offensives » (au pluriel) reconnu : fusion dans « Autre » sur les fiches Bilans Balles perdues, et en défense ballon gagné + faute provoquée | `7d67351` |
| v1.4.5 | 21/12/2026 | Bilans : 2e fiche « Balles perdues » aussi pour l'équipe ; fautes offensives comptées dans « Autre » sur ces fiches | `8da8f73` |
| v1.4.4 | 21/12/2026 | téléphone : Même adversaire en tableaux à bandeau noir (Équipe et Joueurs, une colonne par match avec le score), motif d'absence modifiable sur la fiche joueur, option « Fiches » supprimée (toujours en tableaux) ; Bilans : 2e fiche par joueur « Balles perdues » (camembert des types de pertes, « Transmission » corrigé sur l'image) | `b53a814` |
| v1.4.3 | 20/12/2026 | téléphone : Comparer (sélections A / B en pastilles, résultats en deux barres), Importer, Calendrier et Organisation (cartes), Entraînement, Réglages (liste par familles, icônes au trait, logo Donkidunk), Mon compte, fiche joueur (5 chiffres clés dont BG / PB, onglets) ; ordinateur inchangé | `6f06146` |
| v1.4.2 | 20/12/2026 | Entraînement : 30 min de travail de pied (pied-cheville) ajoutées aux séances du 02/11 au 18/12 ; feuilles e-Marque NM3 : lettres Y, v, w, ç, ë, apostrophes et parenthèses mieux lues, résumé sans temps de jeu accepté, temps de jeu non retenu quand le total de la feuille est faux (prolongations comprises) | `69bcf34` |
| v1.4.1 | 20/12/2026 | tag « Faute offensive » reconnu tout seul : compte un ballon gagné et une faute provoquée (même sans « Perte de balle ») | `c44ceb4` |
| v1.4.0 | 20/12/2026 | version téléphone : barre d'onglets en bas avec les icônes du club, volet « Plus », filtres en pastilles + volet, légendes derrière « ? », pages Matchs (liste, synthèse, Cœur de perf, joueurs en onglets), Saison (Cœur de perf, classements, quarts-temps), NM3 (Ce qui ressort, Comparer par carte), effectif ; ordinateur inchangé. Les décisions « À traiter » (temps de jeu compté ou non, minutes saisies, écart de score accepté, lignes ignorées) sont gardées quand un match est réimporté ou mis à jour | `8f0f3b6` |
| v1.3.14 | 20/12/2026 | Mode sombre / mode clair (bouton « Mode » en haut, choix gardé sur chaque appareil) | `31516a0` |
| v1.3.13 | 20/12/2026 | Joueurs d'un match : cases teintées selon l'écart à sa moyenne de saison et bouton « Écart à sa moyenne » (seuils dans Réglages) ; décimale quand l'arrondi tombe pile sur un objectif raté ; « Cœur de perf » (Réglages, Points, bloc par famille en Saison) ; Comparer : efficacité de l'équipe pour 100 possessions ; Saison : colonne des fautes commises (feuille de match), onglet Quarts-temps (objectifs carton par carton, par quart-temps et match par match), synthèse et ligne Équipe pour 100 possessions ; logo du club agrandi dans son rond (en-tête, écran de chargement, visuels) | `9da79aa` |
| v1.3.12 | 19/12/2026 | NM3 : résumés et feuilles de match PDF acceptés dans Importer (reliés au match par leur date) ; colonne MVP retirée des stats des joueurs. Légendes et explications affichées dans la partie visible de l'écran, au-dessus du bouton de préférence, jamais sous la bande noire du bas. Appui long pour les abréviations aussi sur un ordinateur à écran tactile | `d94add0` |
| v1.3.11 | 19/12/2026 | NM3 : import du résumé et de la feuille de match e-Marque (score, quart-temps, fautes, et par joueur points, tirs réussis, 3 pts, LF, minutes, fautes ; tentatives inconnues). Pertes sans type de nouveau toujours à traiter. Type de perte « Faute offensive » sur un ballon gagné = faute provoquée. Tri : 1er clic du plus grand au plus petit, 2e l'inverse, 3e ordre d'origine. Légendes courtes sans les calculs ; abréviations des colonnes expliquées au survol (ordinateur) ou à l'appui long (téléphone). Flèches ← → : match précédent / suivant. Tableaux NM3 qui tiennent dans la largeur. « plus de pertes / moins de pertes » au lieu des flèches. Logo du chargement entier, halo renforcé | `0bed93b` |
| v1.3.10 | 19/12/2026 | Tri des tableaux par clic sur l'en-tête ; titres de colonnes qui restent visibles ; légendes repliées « ? Légende et calculs » ; « ? » qui explique chaque chiffre calculé ; interrupteur Affichage confortable / compact (gardé sur l'appareil) ; gris des petits textes plus foncé ; écran de chargement BBCO et page dessinée une seule fois ; bandeau « Nouvelle version » au lieu du rechargement automatique ; lecteur PDF et zip téléchargés à la première utilisation, fichiers fixes gardés d'une version à l'autre ; déconnexion qui efface les données de l'appareil (avec alerte si des modifications ne sont pas envoyées) ; journal sans trait quand Annuler est impossible ; NM3 avec / sans : couleur seulement au-dessus du seuil, part des points notés ; À traiter : ballons gagnés « Autre » à revoir quand il manque des fautes provoquées ; un joueur tagué sous deux noms ne compte plus double | `d4c467f` |
| v1.3.9 | 19/12/2026 | Mots de passe : 8 caractères minimum à la création et au changement (à régler aussi dans la console Firebase) | `a5c1fad` |
| v1.3.8 | 19/12/2026 | Sécurité : « Annuler » du journal limité aux endroits où l'auteur a un droit ; ancienne règle « lecteurs » retirée (règles Firebase). À traiter : actions avec plusieurs joueurs (bouton « Garder seulement… »), écart de fautes provoquées avec la feuille, toutes les tâches ignorables par type (pertes sans type comprises). Code : 13 morceaux inutilisés retirés ; polices allégées (1,2 Mo → 240 Ko, même rendu) | `7610ff7` |
| v1.3.7 | 19/12/2026 | NM3 : ★ sur la meilleure ligne parmi celles d'au moins N possessions (seuil simple). Accès : option « accès automatique » d'une invitation, réservée à son adresse e-mail (nouvelles règles Firebase). Matchs : la pastille compte les matchs à traiter | `aca9f37` |
| v1.3.6 | 19/12/2026 | NM3 : pastilles sur valeurs brutes (même 1 possession), remises en jeu sans pastille, nombres bruts colorés ; lecture rapide classée par pts/poss puis pertes/poss puis possessions, meilleur joueur, meilleur play brut + joué ≥ N fois. U18 : matchs sans CSV, tirs réussis affichés avec « – » pour les tentés, ligne Équipe tirée de la feuille (fautes provoquées) | `a305d9f` |
| v1.3.5 | 19/12/2026 | Accès : invitations préparées (un lien par personne, accès réglé à l’avance, demande reliée à l’invitation, acceptation en un clic) | `4198e26` |
| v1.3.4 | 19/12/2026 | NM3 : pastilles jaunes/rouges revues (toutes les colonnes en %, par possession, nombre d’actions pris en compte), colonne Fautes / poss., bloc « Lecture rapide » (meilleur cinq, trio, duo, avec / sans chaque joueur, plays) | `f67596c` |
| v1.3.3 | 18/12/2026 | prénom et nom demandés dès la création du compte, demande d'accès envoyée automatiquement après confirmation de l'adresse (affichée v1.2.11 à l’époque ; numéro 1.3.3 affiché à partir du commit `c601cb3`) | `ef0408b` |
| v1.3.2 | 18/12/2026 | message d'invitation (objet et texte) modifiable dans Réglages › Accès › Inviter (affichée v1.2.10 à l’époque) | `5451612` |
| v1.3.1 | 18/12/2026 | tags Donkidunk non reconnus repérés tout seuls (suggestion orthographe), noms des joueurs et nouveaux tags dans Réglages, mise à jour des matchs déjà enregistrés (affichée v1.2.9 à l’époque) | `93ddbf6` |
| v1.3.0 | 18/12/2026 | gestion des accès (fiches, profils, demandes, invitation, installation, droits ciblés, joueurs visibles, journal) + nouvelles règles Firestore (affichée v1.2.8 à l’époque) | `01ac99f` |
| v1.2.7 | 18/12/2026 | lecteurs, onglet Événements visible en lecture seule, plus de panneau de modification | `5b7c805` |
| v1.2.6 | 18/12/2026 | NM3 Comparer, conditions A et B cumulables (matchs, plays, joueurs sur le terrain, cinq précis) | `c663bb3` |
| v1.2.5 | 18/12/2026 | NM3 Saison et Comparer, filtre joueur sur le terrain et menu des cinq | `7365bd3` |
| v1.2.4 | 18/12/2026 | NM3, filtre par joueur (cinq et plays), menu des cinq, événements au style U18 et modifiables | `0ed8ca3` |
| v1.2.3 | 18/12/2026 | Entraînement, exercices ajoutés à toutes les séances d'une période | `32692dd` |
| v1.2.2 | 18/12/2026 | Entraînement, thématiques en blocs (chaque bloc compte le temps entier, partage en % dans un bloc) | `3d5ff59` |
| v1.2.1 | 18/12/2026 | Entraînement, fiche d'exercice (tout le texte + page de la séance avec les schémas du Word), temps « compte double » pour deux thématiques | `9d3122a` |
| v1.2.0 | 18/12/2026 | onglet Entraînement (U18), séances lues dans le Word ou les PDF, temps par thématique, validation retenue par exercice, thématiques modifiables | `0662b32` |
| v1.1.13 | 18/12/2026 | bouton « À traiter » dans Événements (toutes les actions à traiter, motif sur chaque ligne) | `6ba87f2` |
| v1.1.12 | 18/12/2026 | annuler / rétablir (Ctrl+Z, Ctrl+Y), actions à traiter ouvertes dans Événements, ligne à traiter = panneau d'édition | `5c876a5` |
| v1.1.11 | 18/12/2026 | NM3 en direct, exports Donkidunk successifs fusionnés (actions nouvelles ou corrigées), hors ligne | `14601a2` |
| v1.1.10 | 18/12/2026 | organisation, un seul bouton PDF (Partager le PDF, adresses cliquables) | `8bebff4` |
| v1.1.9 | 18/12/2026 | PDF de l'organisation, adresses cliquables (itinéraire Google Maps) + partage du PDF | `870b2b0` |
| v1.1.8 | 17/12/2026 | U18 organisation, adresse des salles, lien d'itinéraire Google Maps, message pour les parents | `2006897` |
| v1.1.7 | 17/12/2026 | NM3, état de chaque match joué (complet, morceaux, stats joueurs seulement, aucune donnée) | `7ab4c3d` |
| v1.1.6 | 17/12/2026 | NM3, stats des joueurs par match (saisie, onglet Joueurs, Saison › Joueurs) | `9122b13` |
| v1.1.5 | 17/12/2026 | NM3, match « plays seulement » (tableau par play, sans cinq) | `cf8b900` |
| v1.1.4 | 17/12/2026 | import NM3, fautes de frappe des noms de plays corrigées (Tansition → Transition) | `312a059` |
| v1.1.3 | 17/12/2026 | import NM3 sur le modèle U18 (plusieurs fichiers, liste puis vérification, sans calendrier) ; U18 pertes sans type toujours à traiter ; vidéo partielle (quart-temps filmés) sur les matchs U18 et NM3 | `a707fdb` |
| v1.1.2 | 17/12/2026 | Réglages communs aux deux équipes (même page, mêmes boutons de sauvegarde), onglets Effectif et Logos des adversaires en NM3 | `4853a53` |
| v1.1.1 | 17/12/2026 | NM3, logos des adversaires (liste des matchs, en-tête du match, Réglages pour les changer) | `ccf43ea` |
| v1.1.0 | 17/12/2026 | version renommée | `e2c3010` |
| v1.0.23 | 17/12/2026 | équipe NM3 (menu sur la pastille d'équipe) : matchs, import CSV Donkidunk avec reconnaissance des abréviations du cinq à vérifier, efficacité par cinq et par play (match, saison), comparer A/B, effectif | `fc4917b` |
| v1.0.22 | 17/12/2026 | logo U18 de l'image Organisation, cartouche (trait gris et intérieur blanc) gardée, seul le blanc extérieur est retiré | `26f564d` |
| v1.0.21 | 17/12/2026 | image Organisation, logo U18 détouré posé directement sur le fond rouge | `02adb29` |
| v1.0.20 | 17/12/2026 | image Organisation, tableau propre (bandeau arrondi en haut seulement, coins bas arrondis, séparateurs pleine largeur, plus de bande blanche), logos dans des ronds blancs, pied « Horaires donnés à titre indicatif » | `f8e4759` |
| v1.0.19 | 17/12/2026 | image Organisation, « 3 voitures minimum · 10 joueurs + 1 coach » dans Transport pour les déplacements | `5321d5f` |
| v1.0.18 | 17/12/2026 | Événements, types de perte proposés même si le CSV du match n'en contient aucun (colonne créée au choix) | `bd432cc` |
| v1.0.17 | 17/12/2026 | Événements, boutons de tag cliquables pour filtrer (tir réussi, perte de balle…), en plus des menus | `5dbbcef` |
| v1.0.16 | 17/12/2026 | image Organisation des matchs sans temps de route ni horaire sur place, péage masqué s'il vaut 0 | `2b31752` |
| v1.0.15 | 17/12/2026 | Saison › Joueurs, tableau sans défilement et sans chevauchement tirs / pourcentages (moyennes, totaux, efficacité) | `779bf2f` |
| v1.0.14 | 17/12/2026 | tableaux Formes de jeu (saison et match), colonnes de tirs élargies, plus de chevauchement avec les pourcentages | `8c64fe4` |
| v1.0.13 | 17/12/2026 | Joueurs d'un match en efficacité, tableau sans défilement, survol de toute la ligne, couleurs et pourcentages calculés sur les tirs réels du match | `8abb0b0` |
| v1.0.12 | 17/12/2026 | tâche « Actions sans joueur » (tirs, LF, BP, BG, rebonds off/déf sans joueur), attribution du joueur depuis À traiter | `fee7e27` |
| v1.0.11 | 17/12/2026 | onglet Joueurs d'un match en efficacité (/10/20/40 min) ; À traiter, bouton « Importer le CSV » rattaché au match | `d8b073c` |
| v1.0.10 | 15/12/2026 | onglet Infos d'un match, bouton « N'a pas joué » pour retirer un joueur inscrit par erreur et le mettre dans les absences ; fichier de restauration « retirer » | `da80a13` |
| v1.0.9 | 15/12/2026 | match sans CSV, saisie à la main des balles perdues par joueur et par type (onglet Pertes de balle), restaurable par fichier | `337157f` |
| v1.0.8 | 14/12/2026 | Comparer A contre B en moyennes, totaux ou efficacité (/10/20/40 min) dans toutes les vues (par thème, joueur par joueur, graphiques, deux joueurs différents) | `f228612` |
| v1.0.7 | 14/12/2026 | pertes de balle par joueur ou par groupe de joueurs (match et saison), mêmes graphiques et tableaux que pour l'équipe | `7334a91` |
| v1.0.6 | 14/12/2026 | liste des matchs, documents présents en gris et documents manquants (CSV, résumé, feuille) ou minutes non comptées en pastilles jaunes | `2f2d553` |
| v1.0.5 | 14/12/2026 | recadrage de la photo d'un joueur à l'insertion, au format du cadre du bilan (608 × 610) | `b2d4f8b` |
| v1.0.4 | 14/12/2026 | liste des matchs, mention des minutes manquantes ; tableau Saison › Joueurs plus aéré (tirs et pourcentages ne se touchent plus) | `1a9ff0d` |
| v1.0.3 | 14/12/2026 | corrections de points et de tirs par joueur reprises des Excel de match (corrTirs), fichier de corrections restaurable | `42bfa0a` |
| v1.0.2 | 14/12/2026 | Comparer, mode Efficacité (par 10, 20 ou 40 min) et combinaison de plusieurs phases dans une sélection | `8b297f7` |
| v1.0.1 | 14/12/2026 | texte centré dans les pastilles de l'en-tête | `1b1128c` |
| v1.0.0 | 13/12/2026 | version renommée | `a4a67d6` |
| v0.8.13 | 13/12/2026 | Comparer entre saisons (saison par sélection, raccourci saison précédente → actuelle, deux joueurs différents, adversaires sur toutes les saisons) | `831a54f` |
| v0.8.12 | 13/12/2026 | pastille Saison remise au format d'origine (menu au clic) | `cd92a4a` |
| v0.8.11 | 13/12/2026 | plusieurs saisons (menu Saison dans l'en-tête, données, phases, numéros et effectif par saison ; restauration d'un fichier de saison en fusion) | `735be42` |
| v0.8.10 | 13/12/2026 | Comparer, mode Victoires / Défaites (A = matchs gagnés, B = matchs perdus, par période) | `742796c` |
| v0.8.9 | 13/12/2026 | fiche joueur, absence pour blessure avec un second menu « Quelle blessure ? » | `491c890` |
| v0.8.7 | 13/12/2026 | Saison › Joueurs, mode Efficacité (stats rapportées au temps de jeu, pour 10, 20 ou 40 minutes) | `a4430a7` |
| v0.8.6 | 13/12/2026 | Saison › Joueurs, menu « Une stat par match » à droite dans Statistiques et Répartition (bouton dédié retiré) | `34ee9e7` |
| v0.8.5 | 13/12/2026 | Saison › Joueurs, vue « Une stat par match » (choix de la stat, une colonne par match, total et moyenne) | `70ad1bc` |
| v0.8.4 | 13/12/2026 | fiche joueur, matchs non joués en ligne avec le motif d'absence (ou « Pas joué · absence manquante »), correction de l'affichage en vue fiches sur téléphone | `add595f` |
| v0.8.3 | 13/12/2026 | match sans CSV, stats tirées du résumé et de la feuille (remplacées par le CSV s'il arrive ensuite), moyennes de saison qui ignorent les valeurs inconnues | `4c94e8c` |
| v0.8.2 | 12/12/2026 | vue tableaux sur téléphone, tableaux larges défilant au doigt avec la colonne des noms fixe | `d8ec3ec` |
| v0.8.1 | 12/12/2026 | ajout, suppression et ordre des phases dans Réglages › Phases | `fd4b24c` |
| v0.8.0 | 12/12/2026 | noms des phases modifiables (Réglages › Phases : nom complet + acronyme), P1R / P2R2 / P3R3 par défaut | `4fc50f3` |
| v0.7.5 | 12/12/2026 | suppression du filtre Régional / Coupe / Combiné de l'en-tête, période « Championnat » (toutes phases sans la coupe), correction du conflit de style .lb (libellés de synthèse affichés en plein écran) | `521f480` |
| v0.7.4 | 12/12/2026 | notice sous les boutons de sauvegarde (données, restauration, anciennes versions) | `ed74824` |
| v0.7.3 | 12/12/2026 | bandeau du bas toujours collé en bas de l'écran, bouton Se déconnecter à trait plein | `a248003` |
| v0.7.2 | 12/12/2026 | Réglages en onglets (un bouton par rubrique), bouton Se déconnecter dans la rangée | `a2fd98a` |
| v0.7.1 | 12/12/2026 | onglet Réglages aux visuels de l'appli, logos allégés (WebP) et affichés aussitôt, bouton Retirer | `b6ae4da` |
| v0.6.5 | 12/12/2026 | organisation, temps de trajet saisi en heures et minutes | `eeaa029` |
| v0.6.4 | 12/12/2026 | organisation des matchs pour les parents (rendez-vous, départ, arrivée, trajets, image), lecture du calendrier avec salles | `d77ee6b` |
| v0.6.3 | 12/12/2026 | calendrier, VS rouge et @ épais sans cadre, colonnes Rencontre et Lieu retirées | `f873112` |
| v0.6.2 | 12/12/2026 | calendrier, VS / @ entre journée et adversaire, colonne Lieu (adresse de la salle, retenue par adversaire) | `38749bf` |
| v0.6.1 | 12/12/2026 | onglet Calendrier aux visuels de l'appli | `ccb152d` |
| v0.5.3 | 12/12/2026 | griffes de la photo en rouge avec ombre marron, débordant de la photo | `221bb22` |
| v0.5.2 | 12/12/2026 | bilans, matchs joués d'après le calendrier, avertissement données manquantes, logos sans chevauchement, griffes du bandeau | `3cf408d` |
| v0.5.1 | 12/12/2026 | bilans, grande vue au clic, partager tout réparé, nom puis boutons sous chaque fiche, griffes et trames de points | `1e16308` |
| v0.4.3 | 12/12/2026 | fiche joueur, numéro et photo côte à côte, matchs joués en grand, points et éval en dessous | `e55d6b4` |
| v0.4.2 | 12/12/2026 | photo affichée aussitôt à la place du +, boutons de retour (Effectif, Matchs) au design de l'appli | `7a2a609` |
| v0.4.1 | 12/12/2026 | onglet Joueurs (effectif et fiche joueur) aux visuels de l'appli | `8e3c260` |
| v0.3.5 | 12/12/2026 | Comparer, tous les boutons sur une ligne, choix des stats compact (catégorie puis stats, choix gardé d'une catégorie à l'autre) | `f63956d` |
| v0.3.4 | 12/12/2026 | graphiques de Comparer, Données / Évolution, stats au choix par catégorie, toutes les stats par joueur, graphiques face à un adversaire, évolution visible ligne repliée | `3ad3cb4` |
| v0.3.3 | 12/12/2026 | Comparer, plusieurs adversaires regroupables, évolution affichée d'office, graphiques A / B (équipe et joueurs) | `c519401` |
| v0.3.2 | 12/12/2026 | Comparer, tableaux statistiques en colonnes (équipe, joueurs dépliables A/B, adversaire match par match) avec moyennes / totaux / évolution | `87f12d5` |
| v0.3.1 | 12/12/2026 | onglet Comparer aux visuels du match (menu déroulant des matchs, bouton Équipe / Joueurs, boutons joueurs) | `4f8bb14` |
| v0.3.0 | 12/12/2026 | boutons de période noirs, sélectionné en rouge BBCO | `5d876be` |
| v0.2.4 | 12/12/2026 | saison, périodes sous le bandeau, répartition en parts, un graphique à la fois, joueurs comparés, moyennes des types de pertes sur les matchs renseignés | `a27743d` |
| v0.2.3 | 12/12/2026 | saison, colonnes fixes (moyennes/totaux), un tableau de formes à la fois, pertes (centre = toutes les pertes), sous-onglet Répartition des joueurs | `2c18eb8` |
| v0.2.2 | 12/12/2026 | saison, bascule moyennes / totaux (joueurs, formes, pertes) ; BP / BG sur tous les matchs, types sur les matchs saisis | `1cc4e08` |
| v0.2.1 | 12/12/2026 | renommage de version | `4e3f608` |
| v0.1.5 | 12/12/2026 | onglet Saison aligné sur le match (sous-onglets Synthèse, Joueurs, Formes, Pertes ; objectifs intégrés ; QT moyens) | `77d1e06` |
| v0.1.4 | 12/12/2026 | un seul import de match (fichiers cumulés) + import du calendrier PDF de la ligue | `a52f12c` |
| v0.1.3 | 12/12/2026 | tâches À traiter ignorables (une, par type sur un match, par type sur tous les matchs) + rétablir | `b8e453f` |
| v0.1.2 | 12/12/2026 | onglet Matchs = tout le calendrier (joués, à venir, à importer) + bouton Importer par match | `a8626aa` |
| v0.1.1 | 12/12/2026 | import groupé cumulatif (plusieurs sélections, plusieurs dossiers) | `39428b0` |
| v0.1.0 | 12/12/2026 | import groupé (plusieurs CSV / Excel / PDF d'un coup, tri automatique par match) | `ef781c0` |
| v0.0.28 | 12/12/2026 | visuel Match étendu jusqu'aux bords, tableau joueurs agrandi | `cc1dfc7` |
| v0.0.27 | 12/12/2026 | % de tirs (2 pts, 3 pts, LF) dans le tableau du visuel Match, ligne Équipe comprise | `cd71082` |
| v0.0.26 | 12/12/2026 | objectifs intégrés aux cases (synthèse et visuel Match), plus de jauges, pertes : objectif au centre des camemberts, joueurs triés par numéro | `c8ddc5b` |
| v0.0.25 | 12/12/2026 | objectifs par QT sur les cartons, pastilles d'objectif sur la ligne Équipe, objectifs BG/PB dans Pertes, objectifs et ligne Équipe intégrés au visuel Match | `71c6c20` |
| v0.0.24 | 12/12/2026 | bleu / orange limité aux coches, écarts et jauges des objectifs | `0b7cf9a` |
| v0.0.23 | 12/12/2026 | objectifs du match (synthèse, visuel, saison, réglages), code bleu / orange avec jauge et écart | `4e70eea` |
