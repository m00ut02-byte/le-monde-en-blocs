# Vidéo 8 « Chicago a soulevé ses immeubles » (série CHANTIERS) — contrat commun des agents

## Le but
Un short vertical de 46,5 s (1080×1920, 30 i/s) pour la chaîne **« Le Monde en Blocs »** (@lemondeenblocs), série **CHANTIERS** (pastille existante `SERIE_CHANTIERS`). Histoire vraie : en 1860-1861, pour poser ses égouts, Chicago a remonté ses immeubles en brique sur des milliers de vérins à vis, sans les fermer ; les maisons en bois, elles, déménageaient sur des rondins avec leurs habitants. Tout est rendu en code (Remotion + Three.js) en **style blocs** (textures maison), éclairé comme un film. Ton : documentaire amusé, émerveillement, gags visuels (le client qui ne remarque rien, la mule blasée). Modèles techniques les plus récents : `src/blocs/mccurdy/`, `src/blocs/pont/` (même série), `src/blocs/tunnel/`.

Documents à lire avant de travailler :
1. ce contrat ;
2. `src/blocs/chicago/STORYBOARD.md` : le détail de chaque plan. **Il fait foi pour ton plan**, sauf là où ce contrat dit autre chose ;
3. `src/blocs/CATALOGUE.md` : les briques existantes et leurs notices (`src/blocs/notices/`). **On réutilise et on étend, on ne refait pas** ;
4. `src/blocs/notices/kit.md` (et au besoin `src/blocs/castor/CONTRAT.md`) : le kit 3D (`src/blocs/kit/`), ses conventions et ses pièges ;
5. `src/blocs/chicago/timing.ts` : le minutage (source unique de vérité).

## Décisions (elles priment sur tout)
- Sujet, texte et storyboard arrêtés le 16/10/2026. Personne ne pose de question à l'utilisateur : chacun tranche et note ses choix dans son rapport.
- **Budget de tokens très serré : va droit au but, deux itérations d'images au plus, pas d'exploration ni d'option non demandée, rapport final court.** Mais la qualité de l'image est l'identité de la chaîne : aucun raccourci visible.
- Mondo est **guide à 3 moments** : S02 (surgit avec un grand « ? », perplexe devant l'eau au ras des rues), S05 (pointe vers le haut avec sa lune sur « remonter toute la ville »), S10 (rit en se tenant le ventre en regardant le client, reste pour la fin de marque). Absent ailleurs. Brique `src/blocs/marque/guide/`, notice `src/blocs/notices/mondo.md`.
- Voix : ElevenLabs, prise faite et découpée (`public/blocs/chicago/voix/L01…L10.wav`, `src/blocs/chicago/voix.json`). **Ne jamais appeler ElevenLabs, ne jamais lire le fichier `.env`.**
- Fin de marque identique à chaque vidéo (module `src/blocs/marque`), posée par l'assemblage après le dernier plan.
- Gratuit et local : aucun téléchargement, aucun service en ligne, aucun paquet à installer.
- Compatible TikTok : le choléra est SUGGÉRÉ (eau verte, brume, volets clos, drapeau jaune, mouchoir sur le nez), jamais de malade, de mort ni de cercueil.
- Textes à l'écran en français (enseignes « CHAPEAUX », « ÉPICERIE », « IMPRIMERIE », « BANQUE », pancarte « PAS DE FOND »), sauf l'enseigne de l'hôtel « TREMONT HOUSE » (nom propre).

## La voix et les plans (un plan par phrase)
| Plan | Chap. | Voix | Image, en une ligne | Mondo |
|---|---|---|---|---|
| S01 | C1 | L01 « 1861, Chicago. On soulève un hôtel de six étages… avec ses clients dedans. » | L'hôtel Tremont monte sur ses vérins (fente qui s'ouvre sous sa base, cales en croix), contre-plongée qui monte avec lui ; sur « clients », fenêtre éclairée : le client à haut-de-forme sirote son thé, impassible ; tampon 1861 | |
| S02 | C1 | L02 « Pourquoi ? La ville est bâtie sur un marais, au ras du lac. » | Plan large : Chicago basse au bord du lac Michigan, l'eau presque au niveau des rues, roseaux, flaques, voilier ; grue lente | oui (« ? ») |
| S03 | C1 | L03 « Les rues sont des bourbiers. On y plante des pancartes : “pas de fond”. » | Mule enfoncée jusqu'au ventre, charrette penchée ; un homme plante la pancarte « PAS DE FOND » (ploc) ; la mule regarde la caméra, blasée | |
| S04 | C2 | L04 « Sans égouts, l'eau sale stagne… et le choléra frappe. » | Même rue au crépuscule verdâtre : flaques vertes, brume jaune-vert, volets clos, drapeau jaune, passant au mouchoir ; tampon « CHOLÉRA » | |
| S05 | C2 | L05 « La solution : poser les égouts sur les rues, les recouvrir de terre… et remonter toute la ville. » | Coupe de la rue en maquette de studio : la conduite se pose (« égouts »), la terre la recouvre et la rue monte (« terre »), les immeubles montent (« remonter ») ; étiquettes « ÉGOUT », « ANCIENNE RUE », « NOUVELLE RUE » | oui (pointe en haut) |
| S06 | C2 | L06 « Les maisons en bois, on les fait rouler sur des rondins… habitants compris. » | Maison en bois qui roule sur des rondins, tirée par la mule ; deux ouvriers portent le rondin de l'arrière vers l'avant ; la famille dîne derrière la fenêtre, l'enfant fait coucou sur « habitants » | |
| S07 | C3 | L07 « Pour la brique, on glisse des milliers de vérins sous les murs. » | Sous un immeuble : ouvriers à genoux qui glissent des vérins sous une poutre ; travelling le long des rangées qui se perdent au loin ; compteur « 6 000 VÉRINS » | |
| S08 | C3 | L08 « Au coup de sifflet, 600 ouvriers donnent un tour de vis… tous en même temps. » | Le contremaître siffle ; sur « tour », toute la rangée pousse sa barre du même geste ; l'immeuble monte d'un cran ; compteur « 600 OUVRIERS » | |
| S09 | C4 | L09 « Un pâté de maisons entier monte d'1,40 m en 5 jours, boutiques ouvertes. » | L'îlot de Lake Street monte d'un bloc ; clients sur des escaliers de planches, commis qui balaie ; ligne « 1,40 M », compteur « JOUR 1 → 5 » | |
| S10 | C4 | L10 « Et à l'hôtel, les clients n'ont rien senti… sauf que l'escalier de l'entrée devenait plus raide chaque jour. » | Le client sort sur le perron ; trois coupes, un jour chacune, l'escalier de plus en plus raide ; il se gratte la tête, perplexe | oui, reste pour la fin |

Hook à l'écran dès l'image 0 : **« ILS ONT SOULEVÉ CHICAGO »** en très gros (y ≈ 300-700), « CHICAGO » en mot-clé (L01 dit « Chicago » : il s'allume sur le mot).

## Le monde : axes, échelle (les MÊMES cotes pour tous les agents)
- 1 unité ≈ 1 mètre ; Y vers le haut ; +X = est, +Z = sud. Un personnage regarde +Z à yaw 0. L'humain mesure 1,9.
- **La rue de 1860** court le long de X. Ancienne chaussée (boue) à **y = 0**, de z = 2 à z = 14. Trottoir de planches côté nord de z = 0 à z = 2, dessus à y = 0,25. Les immeubles du côté nord ont leur **façade sur le plan z = 0**, tournée vers +Z ; la caméra est en général à z > 0 et regarde vers −Z.
- **Emplacement réservé** : quand la rue reçoit `emplacement` (true), elle laisse VIDE la zone x ∈ [−26, 26], z ∈ [−18, 0] (ni immeuble ni trottoir) pour y poser l'hôtel ou l'îlot de l'agent immeubles ; elle garde la chaussée devant.
- **Hôtel Tremont** (`HotelTremont`) : façade de x = −10 à x = 10 sur z = 0, profondeur jusqu'à z = −16 ; 6 étages de 3,4 m (corniche et toit vers y ≈ 22 + `levee`) ; brique rouge-brun, chaînes d'angle et linteaux de pierre claire, enseigne « TREMONT HOUSE » au-dessus de l'entrée. **`levee` 0…1,8** (m) : tout l'immeuble monte de `levee` ; dans la fente entre y = 0 et y = `levee` on voit les cales de bois en croix et les vérins. Porte d'entrée centrée en x = 0, seuil à y = 0,5 + `levee`. **Escalier de l'entrée** : il part du trottoir (y = 0,25) à z = 1,8 et arrive au seuil à z = 0 ; sa longueur au sol (1,8) ne change JAMAIS, seule sa hauteur suit `levee` : il devient plus raide (5 marches dont la hauteur grandit). Fenêtre du client : au 2e étage (bas de la fenêtre à y = 3,4 + 1,0 + `levee`), à x = −5,1 ; derrière elle, une petite chambre éclairée avec une table et la place du client assis (repère exporté).
- **Îlot de Lake Street** (`IlotLakeStreet`) : six boutiques mitoyennes de 8 m de large, façades de x = −24 à x = 24 sur z = 0, 4 ou 5 étages de 3,2 m, profondeur 12 ; vitrines au rez-de-chaussée, auvents, enseignes peintes ; **`levee` 0…1,42** ; escaliers de planches provisoires devant les portes, adaptés à `levee`.
- **Vérin à vis** (`Verin`) : fût de fonte de 0,36 de large, hauteur fermée 0,55, vis qui sort jusqu'à 0,6 de plus (`sortie` 0…1), tête percée ; **barre de manœuvre** de 1,4 m enfoncée dans la tête (prop `barre`), qui tourne avec `tour` (radians, autour de l'axe vertical). La main de l'ouvrier tient la barre à 0,65 m de l'axe (repère `PRISE_BARRE`). Les vérins sont posés sur des cales, sous une poutre de 0,3 × 0,3. Pour des centaines de vérins : version instanciée.
- **Mule** : la `Mule` existante (`src/blocs/persos/Mule.tsx`, notice `notices/mule.md`). Embourbée en S03 : enfoncée de 0,9 dans la boue (l'agent persos ajoute le geste `embourbee`).
- **Maison en bois** (`MaisonBois`) : deux étages en planches à clin, emprise 8 (X) × 6 (Z), plancher à y = 0,6 posé sur un châssis de poutres et sur 4 rondins de 0,4 de diamètre couchés en travers (axe Z) ; elle avance selon +X de `avance` (m) et les rondins tournent sans glisser (angle = avance / 0,2) ; grande fenêtre sur la façade sud (+Z) qui montre l'intérieur éclairé : une table et trois places assises (père, mère, enfant), repères exportés en coordonnées de la maison.
- **Coupe de la rue** (`CoupeRue`, S05) : maquette en coupe vue de face (plan XY), look de studio clair : strates du sol, ancienne rue à y = 0, deux immeubles coupés de part et d'autre ; `pose` 0…1 (la conduite de brique de 1,2 de diamètre se pose sur l'ancienne rue), `remblai` 0…1 (la terre la recouvre et la rue monte de 1,8), `levee` 0…1 (les immeubles montent de 1,8) ; repères projetables pour les étiquettes 2D (égout, ancienne rue, nouvelle rue).
- Looks : ceux du kit (`kit/saisons.ts`), à fondre avec `mixLook`. Chaque décor exporte ses looks. Les plans sombres (S04, S07, S08) restent LISIBLES : des lanternes et des rais de lumière découpent les silhouettes, jamais un tiers d'image noir.

## Les risques de cette vidéo
- **Le « ça monte » illisible** : 1,8 m sur un immeuble de 22 m ne se voit pas en plan large. Il se voit par la FENTE qui s'ouvre sous la base (vérins, cales, lumière qui passe dessous), par les repères fixes (trottoir, passants, lampadaire) et par l'escalier qui se raidit. Toujours cadrer un repère fixe à côté de ce qui monte.
- **Brique uniforme** : un immeuble de brique plein cadre devient vite un mur « moquette ». Varier les teintes par bloc, chaînes d'angle, corniches, linteaux, fenêtres à carreaux éclairées, volets, enseignes, gouttières.
- **Sujets petits** : en plan moyen, le personnage principal occupe au moins 25 % de la largeur ; le client de S01 et S10 et la mule de S03 sont des sujets principaux.
- **Foule de 600** : quelques ouvriers complets au premier plan (6 à 10, chacun décalé d'un temps), puis des silhouettes simples dans la profondeur.

## Qui fait quoi (ne touche qu'à TES fichiers ; n'édite jamais `src/Root.tsx`, `timing.ts`, ni le fichier d'un autre)
| Agent | Fichiers | Exports attendus (noms imposés) | Composition de test |
|---|---|---|---|
| immeubles | `src/blocs/chicago/decors/Hotel.tsx`, `decors/Ilot.tsx`, `src/blocs/chicago/objets/Verin.tsx` + sous-dossiers à toi (`decors/immeubles/`) | **Commencer par `Verin`** (cotes du contrat ; props `tour`, `sortie`, `barre`) et `RangeeVerins` (instanciée : `n`, `pas`, `tour`, `sortie`), `Calage` (pile de cales en croix de hauteur réglable), `Poutre` ; `PRISE_BARRE`. `HotelTremont` (props `f`, `levee`, `fenetreAllumee`, `tranchee` : fente et vérins visibles dessous), `REPERES_HOTEL` (porte, seuil, marches en fonction de `levee`, place du client assis derrière la fenêtre, position des rangées de vérins, caméras conseillées S01 large, S01 fenêtre, S10 perron), `IlotLakeStreet` (props `f`, `levee`, `boutiques` ouvertes), `REPERES_ILOT` (portes, escaliers, caméra conseillée S09), `LOOK_MATIN_DORE` | `ChicagoTestImmeubles` → `src/blocs/chicago/tests/TestImmeubles.tsx` |
| rue | `src/blocs/chicago/decors/Rue.tsx`, `decors/MaisonBois.tsx`, `src/blocs/chicago/objets/Pancarte.tsx` + sous-dossier à toi (`decors/rue/`) | `RueBoueuse` (rue de 1860 aux cotes du contrat : boue brune luisante en relief, ornières, flaques, trottoir de planches, façades de bois et de brique basses du côté nord et du côté sud, lampadaires à gaz, poteaux d'attache, charrette penchée ; props `f`, `emplacement`, `malade` 0…1 = flaques vertes, brume jaune-vert, volets clos, drapeau jaune), `Pancarte` (« PAS DE FOND », planche de bois en blocs, texte pixel lisible, `enfoncement`, éclaboussures), `MaisonBois` (aux cotes du contrat, `avance`, intérieur éclairé, repères des places et de l'attelage de la mule), `LOOK_RUE_JOUR`, `LOOK_MIASME`, `LOOK_APRES_MIDI`, `REPERES_RUE` (caméras conseillées S03, S04, S06, et S01 / S09 / S10 pour la rue autour de l'emplacement) | `ChicagoTestVille` → `src/blocs/chicago/tests/TestVille.tsx` |
| lac | `src/blocs/chicago/decors/VueLac.tsx`, `decors/CoupeRue.tsx` + sous-dossier à toi (`decors/lac/`) | `VueLac` (plan large S02 : ville basse de bois et de brique au bord du lac Michigan, eau du kit à peine sous le niveau des rues, roseaux, flaques, rivière avec voilier, un immeuble de brique plus haut au centre ; caméra de grue conseillée ; repère pour Mondo), `CoupeRue` (aux cotes du contrat, props `pose`, `remblai`, `levee`, repères projetables), `LOOK_LAC`, `LOOK_STUDIO_COUPE`, `REPERES_LAC` (caméras conseillées S02, S05) | `ChicagoTestLac` → `src/blocs/chicago/tests/TestLac.tsx` |
| persos | `src/blocs/persos/` (extension de l'humain et de la mule sans changer l'existant ; méthode de `humain/pont.ts`, `humain/tunnel.ts`, `humain/mccurdy.ts`) | **Ouvrier de 1860** (casquette plate, chemise claire manches retroussées, bretelles, pantalon brun ; variantes de teintes et de visages) : pousser une barre de vérin d'un cran (anticipation, poussée, retour ; la tête du vérin tourne avec lui), à genoux glisser un vérin sous une poutre, porter un rondin à deux. **Contremaître** (chapeau melon, gilet, grosse moustache) : siffler (inspire, joues gonflées, bras levé). **Client de l'hôtel** (haut-de-forme, redingote bordeaux, favoris) : assis lire le journal et siroter un thé sans que la tasse tremble, sortir sur un perron, monter ou regarder un escalier, se gratter la tête sous le chapeau, perplexe. **Famille** (père, mère en robe longue, enfant plus petit) : assis à table, manger, lever un verre, l'enfant fait coucou. **Passant au mouchoir** (S04). **Planteur** de pancarte (enfoncer une pancarte dans la boue, réutiliser le geste de `humain/pont.ts`). **Commis** qui balaie. **Mule** : geste `embourbee` (enfoncée, se débat, oreilles, regard caméra blasé), tirer une charge. Repères de mains (`priseHumain`, `mainsHumain`) | `ChicagoTestPersos` → `src/blocs/chicago/tests/TestPersos.tsx` |
| habillage | `src/blocs/chicago/Habillage.tsx` + `src/blocs/chicago/habillage/*` (en réutilisant `mccurdy/habillage/index`, `tunnel/habillage/index`, `pont/habillage/index`, `wombat/habillage/index`, `parachute/habillage/index` SANS les modifier) | `Habillage` (hook « ILS ONT SOULEVÉ CHICAGO », pastille `SERIE_CHANTIERS`, sous-titres L01 à L10, filigrane), `TEXTES`, `TamponAnnee` réglé (1861), `TamponCholera` (tampon rouge « CHOLÉRA »), `CompteurVerins` (« 6 000 VÉRINS », qui grimpe), `CompteurOuvriers` (« 600 OUVRIERS »), `LigneMetres` réglée (« 1,40 M »), `CompteurJours` (« JOUR 1 » → « JOUR 5 », piloté), `EtiquetteCoupe` (« ÉGOUT », « ANCIENNE RUE », « NOUVELLE RUE », à pointe, posée par le chapitre sur des repères projetés), `FlecheHaut` (grande flèche ↑), lettrage avec « É », « È », « Ô », « , » et « → » | `ChicagoTestHabillage` → `src/blocs/chicago/tests/TestHabillage.tsx` |
| sons | `audio/chicago_sons.py`, `public/blocs/chicago/son/*`, `src/blocs/chicago/sons.json` | catalogue des sons + musique (piano de saloon / banjo entraînant des années 1860, en sourdine sous la voix) | — |
| chapitre Cn | `src/blocs/chicago/chapitres/Cn.tsx` + `chapitres/cn/*` | `Cn` (f = image GLOBALE), `CUES_Cn` | `ChicagoCn` (seul) et `ChicagoCnHabille` (avec le calque global) |
| mixage | `audio/chicago_mix.py`, `public/blocs/chicago/mix.wav` | — | — |
| assemblage | `src/blocs/chicago/ChicagoLong.tsx`, `timing.ts` (GAP_MIN seulement) | `ChicagoLong` | `ChicagoLong` |
| miniature | `src/blocs/chicago/Miniature.tsx` | `ChicagoMiniature` | `ChicagoMiniature` |

Toutes ces compositions sont déjà déclarées dans `src/Root.tsx` avec des fichiers provisoires : remplace le contenu de TON fichier en gardant le nom exporté. Il y a **4 chapitres** : C1 (S01, S02, S03), C2 (S04, S05, S06), C3 (S07, S08), C4 (S09, S10). Chaque décor s'ajoute à `src/blocs/chicago/decors/index.ts` / `objets/index.ts` : ces deux fichiers d'index sont PARTAGÉS, chaque agent n'y AJOUTE que ses propres lignes `export … from`, sans toucher aux autres.

**Chaque agent de brique écrit sa notice** `src/blocs/notices/<brique>.md` (API exacte, exemple, limites ; courte) et ajoute sa ligne à `src/blocs/CATALOGUE.md` (une ligne, sans réécrire le reste du fichier).

**Si tu ÉTENDS une brique existante** (nouveau geste, option, variante, même dans un fichier à part) : mets aussi à jour la ligne de CETTE brique dans `src/blocs/CATALOGUE.md` (ce qu'elle sait faire désormais, « vidéo 8 ») et ajoute une section « Ajouts de la vidéo 8 » à SA notice (`src/blocs/notices/<brique>.md`, API exacte). Sinon la vidéo suivante ne voit pas ton ajout et le refait (règle n° 2 bis du catalogue).

## Minutage (`src/blocs/chicago/timing.ts`)
- `VOIX` (phrases placées, avec `mots` minutés et `affiche`), `SHOTS` (S01…S10), `CHAPITRES` (C1…C4), `FIN_MARQUE`, `DURATION`, `motAt(id, i)`, `motDe(id, 'fragment')`, `finMot`, type `Cue`.
- **Aucun numéro d'image en dur** : tout suit SHOTS / VOIX / motAt / motDe. Exemples : `motDe('L01', 'clients')`, `motDe('L03', 'pancartes')`, `motDe('L05', 'égouts')`, `motDe('L05', 'terre')`, `motDe('L05', 'remonter')`, `motDe('L06', 'habitants')`, `motDe('L08', 'sifflet')`, `motDe('L08', 'tour')`, `motDe('L10', 'escalier')`, `motDe('L10', 'raide')`.
- Seul l'assemblage modifie `timing.ts` (les silences `GAP_MIN`). Un chapitre qui a besoin de plus d'air le demande dans son rapport.

## Vérifier son travail (obligatoire) — et ménager le disque
- **Chaque lancement de Remotion laisse environ 0,5 Go dans le dossier temporaire** : regroupe tes images fixes dans UN lancement avec un script du genre de `out/blocs/tunnel/c1/stills.mjs` (il empaquette une fois, rend plusieurs images, puis supprime son empaquetage) ; recopie-le dans ton dossier `out/blocs/chicago/<toi>/` et adapte-le. Ne supprime rien d'autre dans le dossier temporaire.
- Une séquence : `npx remotion render src/index.ts <Composition> out/blocs/chicago/<dossier>/<nom>.mp4 --gl=angle --concurrency=2 --log=error`, puis une planche : `ffmpeg -y -v error -i <mp4> -vf "fps=4,scale=216:-1,tile=8x5" -frames:v 1 <planche>.png`. `--gl=angle` est obligatoire. Plusieurs agents rendent en même temps.
- REGARDE tes images (outil Read) et corrige ; deux itérations. Laisse une planche de synthèse `out/blocs/chicago/<ta brique ou ton chapitre>/planche.png`.
- Juger sans complaisance, comme un spectateur exigeant sur téléphone.
- Rapport final : court, factuel (chemins, API exacte avec les props, constantes exportées, limites connues). Il est lu par d'autres agents.

## Goûts de l'utilisateur (non négociables)
- **Jamais de personnage figé** : écrasement et étirement de 15 à 20 %, anticipation, rebonds amortis, suivi décalé, regards et clignements fréquents, petits effets (poussière, éclats de boue, vapeur du thé), caméra qui vit. Dans un groupe, chacun est décalé d'un temps (sauf le « tous en même temps » de S08, qui est le gag : un même geste, avec de petits décalages de visage et de regard).
- Personnages **simples**, grand visage pixel lisible, expressions par textures.
- **La lumière est le levier n° 1** : sources visibles, ombres longues et douces, ombrage des recoins, brume colorée, halo, profondeur de champ en gros plan. Référence : « un film tourné dans un monde en blocs avec un shader pack », jamais « un jeu mobile ».
- Pas de plan « figurines » : en plan moyen le sujet occupe au moins 25 % de la largeur ; pas de masse sombre sans fonction ; pas de personnages qui se chevauchent ou se traversent ; rien d'enterré ni de flottant (sauf la mule embourbée, voulue).
- Pas de trou de plus de 0,8 s sans voix NI mouvement NI son marquant.

## Organisation de l'écran (calques 2D par-dessus la 3D)
- Pastille de série « CHANTIERS » en haut à gauche (y ≈ 130-200). Hook en haut pendant S01 (y ≈ 300-700). Filigrane de la chaîne : voir la règle de placement dans `src/blocs/marque/Filigrane.tsx` (ne rien poser d'important dans son coin).
- Sous-titres mot par mot : bande y ≈ 1180-1420. **Ni visage, ni Mondo, ni action principale dans cette bande** pendant que la voix parle (cadrer le sujet entre y ≈ 500 et 1150).
- Zones sûres : 120 px en haut, 350 px en bas, 140 px à droite.
- Un seul calque d'information par plan (celui du storyboard). Tout texte est vérifié lettre par lettre en taille téléphone (dans une police pixel, C, O, G, Q, E se confondent vite).

## Conventions de code (rappel du kit)
- Tout est une fonction pure du numéro d'image : pas de `Math.random`, pas de `Date`, pas d'animation par `useFrame`.
- `VoxelWorld` met les maillages en cache par grille : mémoriser la `Grid` au niveau du module et réutiliser la MÊME instance d'un plan à l'autre. Ne jamais reconstruire un maillage à chaque image : ce qui bouge (immeuble qui monte, maison qui roule, terre qui monte) se déplace par une transformation de groupe ou par petits maillages qui apparaissent (méthode de `src/blocs/pyramide/decors/Pyramide.tsx`).
- Code et commentaires en français, TypeScript strict, composants React fonctionnels, style du projet.
- Polices installées : `@fontsource/pixelify-sans`, `silkscreen`, `press-start-2p`, `rubik`, `lilita-one`.
- **Ton code doit compiler à tout moment** (`npx tsc --noEmit -p .` avant chaque rendu) : tous les agents partagent le même projet, un fichier cassé bloque les rendus des autres. Si une erreur vient d'un fichier qui n'est pas à toi, attends une minute et réessaie ; ne corrige jamais le fichier d'un autre, signale-le dans ton rapport.

## Pièges connus
- ThreeCanvas + effets : image vide au premier rendu, corrigé par `AdvanceAfterEffects` dans `kit/Stage.tsx` (ne pas l'enlever).
- Mondo en décor : sans lampes locales et avec trop de halo, son bleu vire au violet sous une lumière chaude (voir `src/blocs/marque/banniere/`).
- Le minutage des mots est précis à ±0,1 s : caler les actions sur le début du mot, pas plus fin.
- Points faibles des vidéos précédentes à ne pas refaire : tiers bas de l'image vide, noir ou uni ; mur sans relief plein cadre ; « C » lu « O » ; plan figurines ; texture « moquette » ; milieu de vidéo trop calme ; sujets petits et haut placés.
- Sous Windows, `import '../habillage'` se résout sur `Habillage.tsx` : importer `'../habillage/index'`.
- Deux faces dans le même plan clignotent : décaler d'un bloc ou de quelques centimètres (façade et trottoir, boue et planches, immeuble et rue).
- Des décors gardent des éléments même masqués : vérifier le cadre.
- Ne jamais faire `cd` dans un sous-dossier.
