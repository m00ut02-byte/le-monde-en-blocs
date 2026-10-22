# Vidéo 7 « le mannequin du train fantôme » (Elmer McCurdy) — contrat commun des agents

## Le but
Un short vertical d'environ 61 s (1080×1920, 30 i/s) pour la chaîne **« Le Monde en Blocs »** (@lemondeenblocs), premier épisode de la série **HISTOIRES VRAIES** (Halloween, concours TikTok #HalloweenMovie). L'histoire vraie d'Elmer McCurdy : braqueur tué en 1911, embaumé et exposé par un croque-mort, emporté par des forains, 60 ans de foires et de musées, devenu « mannequin » de train fantôme et découvert en 1976 pendant un tournage télé quand son bras s'est détaché. Tout est rendu en code (Remotion + Three.js) en **style blocs** (textures maison), éclairé comme un film. Ton : conte de l'étrange au coin du feu, frisson d'Halloween, pointe d'humour noir. Les vidéos 5 (`src/blocs/pont/`) et 6 (`src/blocs/tunnel/`) sont les modèles techniques les plus récents.

Documents à lire avant de travailler :
1. ce contrat ;
2. `src/blocs/mccurdy/STORYBOARD.md` : le détail de chaque plan. **Il fait foi pour ton plan**, sauf là où ce contrat dit autre chose ;
3. `src/blocs/CATALOGUE.md` : les briques existantes et leurs notices (`src/blocs/notices/`). **On réutilise et on étend, on ne refait pas** ;
4. `src/blocs/castor/CONTRAT.md` et `src/blocs/notices/kit.md` : le kit 3D (`src/blocs/kit/`), ses conventions et ses pièges ;
5. `src/blocs/mccurdy/timing.ts` : le minutage (source unique de vérité).

## Décisions de l'utilisateur (elles priment sur tout)
- Sujet, texte et storyboard validés le 16/10/2026. Personne ne lui pose de question : chacun tranche et note ses choix dans son rapport.
- **Budget de tokens très serré : va droit au but, deux itérations d'images au plus, pas d'exploration ni d'option non demandée, rapport final court.** Mais la qualité de l'image est l'identité de la chaîne : Opus à l'écran, aucun raccourci visible.
- **Compatible TikTok, jamais répugnant** : Elmer est un personnage en blocs ; embaumé = peau brun cuir, yeux fermés, bouche entrouverte, AUCUNE plaie, aucun sang, rien de décomposé. L'os du bras est un simple bloc blanc net. **Pas de corde au cou** : suspendu par une corde passée sous les bras. Le coup de feu de S05 n'est pas montré (lumière à la porte de la grange, corbeaux).
- Mondo est **guide à 3 moments** : S04 (surgit avec une petite lanterne, « remontons le temps »), S10 (gêné, hausse les épaules), S13 (frissonne, se cache derrière sa lune, reste pour la fin de marque). Absent ailleurs. Brique `src/blocs/marque/guide/`, notice `src/blocs/notices/mondo.md`.
- Voix : ElevenLabs, prise faite et découpée (`public/blocs/mccurdy/voix/L01…L13.wav`, `src/blocs/mccurdy/voix.json`). **Ne jamais appeler ElevenLabs, ne jamais lire le fichier `.env`.**
- Fin de marque identique à chaque vidéo (module `src/blocs/marque`), posée par l'assemblage après le dernier plan.
- Gratuit et local : aucun téléchargement, aucun service en ligne, aucun paquet à installer.
- Vérification des faits légère : pas de source à l'écran ; s'en tenir aux textes du storyboard. L'affiche « SHE FREAK » est INVENTÉE (lettrage de la chaîne), jamais une copie de l'affiche réelle.

## La voix et les plans (un plan par phrase)
| Plan | Chap. | Voix | Image, en une ligne | Mondo |
|---|---|---|---|---|
| S01 | C1 | L01 « 1976. Une équipe de télé tourne dans un train fantôme, en Californie. » | Train fantôme de nuit (néons, wagonnet monstre, décors de carton), équipe de tournage 1970 (caméra, projecteurs, fumée), au fond la silhouette fluo suspendue ; travelling avant ; tampon 1976 | |
| S02 | C1 | L02 « Un technicien déplace un mannequin pendu… et son bras se détache. » | Le technicien tire le « mannequin » fluo raide ; sur « détache » le bras droit lui reste dans la main ; il se fige | |
| S03 | C1 | L03 « Dedans, il y a un os. Ce mannequin… était un homme. » | Gros plan du bras : os blanc au bout ; puis zoom lent sur le visage fluo, yeux fermés ; il lâche le bras et recule | |
| S04 | C2 | L04 « 1911, Oklahoma. Elmer McCurdy braque un train. » | Flash-back sépia : prairie au couchant, train à vapeur arrêté, Elmer vivant (chapeau, foulard, moustache) monte dans le wagon revolver levé au ciel ; tampon 1911 | oui (lanterne) |
| S05 | C2 | L05 « Butin : 46 dollars et deux cruches de whisky. La police l'abat. » | Elmer ressort déçu avec un petit sac et deux cruches, compteur « 46 $ » ; puis la grange au crépuscule cernée de lanternes, éclair à la porte, corbeaux qui s'envolent | |
| S06 | C2 | L06 « Personne ne réclame son corps. Le croque-mort l'embaume… et l'expose. » | Boutique du croque-mort : il attend, montre, soupir ; puis Elmer embaumé debout dans un cercueil dressé dans le coin | |
| S07 | C2 | L07 « Pour le voir, on glisse une pièce dans sa bouche. » | File de curieux 1910 ; une pièce glissée dans la bouche, tintement, éclat ; le croque-mort se frotte les mains | |
| S08 | C3 | L08 « Puis deux forains se font passer pour ses frères, et l'emportent. » | Deux forains jumeaux faussement éplorés ; ils chargent le cercueil sur une charrette de foire tirée par la mule, se tapent dans la main, filent | |
| S09 | C3 | L09 « Fêtes foraines, musées du crime, trains fantômes : pendant 60 ans, il passe de main en main. » | Montage rapide calé sur les mots : tente rayée et foule, musée du crime, entrée de train fantôme ; tampons 1916 → 1933 → 1967 → 1976 | |
| S10 | C3 | L10 « Jusqu'à ce que plus personne ne sache qu'il est vrai. » | Atelier : un pinceau géant le recouvre d'orange fluo, étiquette « MANNEQUIN » | oui (gêné) |
| S11 | C4 | L11 « Dans sa bouche, le légiste retrouve une pièce de 1924. » | Salle du légiste carrelée, lampe suspendue ; pince, pièce « 1924 » en gros plan ; Elmer sous un drap, seul le visage fluo visible | |
| S12 | C4 | L12 « En 1977, on l'enterre enfin, sous du béton, pour qu'il ne bouge plus jamais. » | Cimetière de Guthrie, jour pâle : cercueil descendu, bétonnière, béton qui recouvre, stèle « ELMER McCURDY », coup de truelle final ; tampon 1977 | |
| S13 | C4 | L13 « Mais vous pouvez encore l'apercevoir… dans un film d'horreur : She Freak, sorti en 1967. » | Salle de cinéma noire, écran : affiche inventée « SHE FREAK · 1967 », petite silhouette orange dans un coin du film ; spectateurs qui frissonnent | oui, reste pour la fin |

Hook à l'écran dès l'image 0 : **« LE MANNEQUIN DU TRAIN FANTÔME »** en très gros (y ≈ 300-700), « TRAIN FANTÔME » en mot-clé.

## Les états d'Elmer (un seul personnage, trois états)
- `vivant` (S04-S05) : hors-la-loi de 1911, chapeau marron cabossé, foulard rouge, grosse moustache, gilet, chemise claire, revolver ; visage expressif (fanfaron, puis déçu).
- `embaume` (S06-S09, S12) : même silhouette, costume sombre de croque-mort, peau brun cuir, yeux fermés, bouche légèrement entrouverte, totalement raide, mains le long du corps.
- `fluo` (S01-S03, S10-S11) : l'embaumé repeint en ORANGE FLUO (peau et vêtements), légèrement lumineux sous les néons ; même raideur. Le bras droit est détachable (S02-S03).
Un corps raide ne joue pas, mais **l'image ne se fige jamais** : léger balancement quand il est suspendu ou porté, caméra qui vit, lumières qui vacillent, et tous les VIVANTS autour réagissent fort.

## Le monde : axes, échelle (les MÊMES cotes pour tous les agents)
- 1 unité ≈ 1 mètre ; Y vers le haut ; +X = est, +Z = sud. Un personnage regarde +Z à yaw 0. L'humain mesure 1,9 (Elmer aussi).
- **Cercueil** (le même partout : S06, S07, S08, S12) : forme hexagonale classique, extérieur 0,75 de large × 2,15 de long × 0,55 de profondeur, intérieur 0,62 × 2,0 × 0,45, couvercle séparé ; il peut être couché (S08, S12) ou dressé debout (S06-S07, Elmer debout dedans, pieds au fond). Bois sombre.
- **Potence de décor du train fantôme** : poutre transversale à y = 2,9 ; corde passée sous les bras ; les pieds d'Elmer pendent à y ≈ 0,5 au-dessus du sol.
- **Bras droit détachable** : pivot à l'épaule droite ; `BrasElmer` est un composant à part (avec l'os blanc au bout de l'épaule) que le technicien tient par le poignet.
- **Wagon du train de 1911** : plancher à y = 1,2, porte coulissante sur le flanc sud (+Z), marchepied ; la voie suit l'axe X.
- **Charrette de foire** : plateau à y = 1,0, 3,2 de long (axe X) × 1,6 de large, roues à rayons, peinte de couleurs de foire ; tirée par la **Mule** existante (`src/blocs/persos/Mule.tsx`, notice `notices/mule.md`) attelée à l'avant (+X).
- Looks : ceux du kit (`kit/saisons.ts`), à fondre avec `mixLook`. Chaque décor exporte son ou ses looks. Les plans de nuit restent LISIBLES : jamais de tiers d'image noir, des lumières locales (néons, ampoules, lanternes, projecteurs) qui découpent les silhouettes.

## Les risques de cette vidéo
- **Nuit illisible** (S01-S03, S05 grange, S13 cinéma) : les sujets éclairés par des sources visibles, fond coloré (néons verts et violets, ciel de crépuscule), jamais une masse noire.
- **Trop macabre** : voir « Décisions ». En cas de doute, plus cartoon, plus drôle.
- **Elmer petit** : en plan moyen il occupe au moins 25 % de la largeur ; dans S02-S03 et S06-S07 il est un sujet principal.
- **Montage S09** trop rapide pour être lu : chaque lieu tient au moins 1 s, un seul sujet clair par lieu.

## Qui fait quoi (ne touche qu'à TES fichiers ; n'édite jamais `src/Root.tsx`, `timing.ts`, ni le fichier d'un autre)
| Agent | Fichiers | Exports attendus (noms imposés) | Composition de test |
|---|---|---|---|
| persos | `src/blocs/persos/` (extension de l'humain sans changer l'existant ; méthode de `humain/pont.ts` et `humain/tunnel.ts`) | **Elmer** : tenue `elmer` avec prop `etat` (`vivant`, `embaume`, `fluo`) ; gestes vivant : marcher fanfaron, monter dans un wagon revolver levé au ciel, ressortir déçu un petit sac à la main et deux cruches sous les bras ; états figés : raide debout, suspendu (balancement), porté ; option `sansBrasDroit` ; `BrasElmer` (bras droit seul, os blanc à l'épaule, tenu par le poignet). **Croque-mort** (haut-de-forme, redingote, longue figure pâle) : attendre en regardant sa montre, soupirer, se frotter les mains, rendre un cercueil. **Forains** (deux jumeaux, canotier, gilet rayé, moustache fine ; variante `b`) : faux pleurs au mouchoir, porter un cercueil à deux, se taper dans la main, filer. **Technicien 1976** (casquette, chemise à carreaux, jean) : tirer un mannequin, se figer bras tendu (bras détaché en main), lâcher et reculer horrifié. **Légiste** (blouse blanche, lunettes) : se pencher, tenir une pince et lever une petite pièce. **Curieux de 1910** (homme à canotier, femme en robe longue et chapeau) : faire la queue, se pencher, glisser une pièce. **Spectateurs de cinéma** : assis, sursauter. Repères de mains (`priseHumain`, `mainsHumain`) | `McCurdyTestPersos` → `mccurdy/tests/TestPersos.tsx` |
| trainfantome | `src/blocs/mccurdy/decors/TrainFantome.tsx`, `decors/Cinema.tsx` + sous-dossiers à toi | `TrainFantome` (intérieur de nuit : rails, wagonnets à tête de monstre, néons verts et violets, squelettes et chauves-souris de carton, toiles d'araignée, fumée basse ; équipe de tournage des années 1970 : caméra sur trépied, deux projecteurs à faisceau visible, câbles ; potence de décor aux cotes du contrat, avec la place d'Elmer ; prop `projecteurs` 0…1), `Cinema` (salle noire, rangées de fauteuils rouges, écran lumineux avec un emplacement d'affiche : `repereEcran` projetable pour que le chapitre y pose l'affiche 2D, lumière de l'écran sur les visages), `LOOK_TRAIN`, `LOOK_CINEMA`, `REPERES_TRAIN` (potence, place du technicien, caméras conseillées S01, S02, S03), `REPERES_CINEMA` (fauteuils, caméra S13) | `McCurdyTestTrainFantome` → `tests/TestTrainFantome.tsx` |
| ouest | `src/blocs/mccurdy/decors/Ouest.tsx`, `decors/Boutique.tsx`, `src/blocs/mccurdy/objets/Cercueil.tsx`, `objets/Charrette.tsx`, `objets/TrainVapeur.tsx` + sous-dossiers à toi | **Commencer par `Cercueil`** (cotes du contrat ; props `debout`, `ouvert` 0…1, `f`), d'autres agents l'importent. `Ouest` (prairie de l'Oklahoma, herbes hautes, voie ferrée, poteaux télégraphiques, collines ; la grange de bois rouge délavé avec porte, lanternes de shérifs autour, corbeaux qui s'envolent pilotés par `envol` 0…1, éclair à la porte `eclair` 0…1 ; on peut s'appuyer sur le mailleur à champ de hauteurs de `pont/decors/arizona/` et la prairie de `tunnel/decors/`), `TrainVapeur` (locomotive noire et rouge + 2 wagons, panache de vapeur en cubes, porte coulissante qui s'ouvre `porte` 0…1), `Boutique` (intérieur du croque-mort à Pawhuska : bois sombre, cercueils debout au mur, horloge, vitrine, comptoir, pancarte au-dessus du coin d'Elmer), `Charrette` (charrette de foire peinte, aux cotes du contrat, roues qui tournent `roule`), `LOOK_SEPIA_COUCHANT` (flash-back chaud, sépia), `LOOK_GRANGE` (crépuscule), `LOOK_BOUTIQUE`, `REPERES_OUEST` (wagon, grange, coin d'Elmer, caméras conseillées S04, S05, S06, S07, S08) | `McCurdyTestOuest` → `tests/TestOuest.tsx` |
| foire | `src/blocs/mccurdy/decors/Foire.tsx`, `decors/Legiste.tsx`, `decors/Cimetiere.tsx`, `src/blocs/mccurdy/objets/Accessoires.tsx` + sous-dossiers à toi | `Foire` (prop `lieu` : `tente` = tente rayée de fête foraine avec guirlandes d'ampoules et estrade ; `musee` = musée du crime, vitrines et écriteau « MUSÉE DU CRIME » ; `entree` = façade de train fantôme, tête de monstre et néons ; `atelier` = atelier de peinture de décors pour S10), `Legiste` (salle carrelée blanc-vert, lampe suspendue, table métallique), `Cimetiere` (cimetière de Guthrie au jour pâle, tombes, arbre nu, fosse ouverte où le `Cercueil` de l'agent ouest descend `descente` 0…1, bétonnière qui déverse `beton` 0…1, béton gris qui remplit et se lisse, stèle « ELMER McCURDY »), accessoires : `Piece` (pièce de monnaie en blocs, `annee` affichée « 1924 » lisible en gros plan, éclat), `Cruche`, `SacButin`, `Revolver`, `PinceauGeant`, `Pince`, `Truelle`, `Lanterne` (petite lanterne pour la lune de Mondo, flamme qui vacille), `LOOK_FOIRE`, `LOOK_LEGISTE`, `LOOK_CIMETIERE`, `REPERES_FOIRE` (caméras conseillées S09 par lieu, S10, S11, S12) | `McCurdyTestFoire` → `tests/TestFoire.tsx` |
| habillage | `src/blocs/mccurdy/Habillage.tsx` + `mccurdy/habillage/*` (en réutilisant `src/blocs/tunnel/habillage/index`, `pont/habillage/index`, `wombat/habillage/index`, `parachute/habillage/index` SANS les modifier) | `Habillage` (hook « LE MANNEQUIN DU TRAIN FANTÔME », pastille de la NOUVELLE série « HISTOIRES VRAIES » en orange Halloween `#FF7A1A` avec une petite icône (bougie ou crâne simple), sous-titres L01 à L13, filigrane), `TEXTES`, `SERIE_HISTOIRES_VRAIES`, `TamponAnnee` réglé (1976, 1911, 1977, et la suite 1916 → 1933 → 1967 → 1976 de S09), `Compteur46` (« 46 $ »), étiquette « MANNEQUIN » (collée, de travers), `AfficheSheFreak` (affiche de film d'horreur INVENTÉE en 2D, lettrage pixel « SHE FREAK », « 1967 », style affiche de foire, silhouette orange dans un coin ; props `largeur`, `lueur`, à poser par le chapitre sur l'écran du cinéma), lettrage avec « Ô », « $ » et apostrophe | `McCurdyTestHabillage` → `tests/TestHabillage.tsx` |
| sons | `audio/mccurdy_sons.py`, `public/blocs/mccurdy/son/*`, `src/blocs/mccurdy/sons.json` | catalogue des sons + musique (boîte à musique ou orgue de foire inquiétant, en sourdine sous la voix) | — |
| chapitre Cn | `src/blocs/mccurdy/chapitres/Cn.tsx` + `chapitres/cn/*` | `Cn` (f = image GLOBALE), `CUES_Cn` | `McCurdyCn` (seul) et `McCurdyCnHabille` (avec le calque global) |
| mixage | `audio/mccurdy_mix.py`, `public/blocs/mccurdy/mix.wav` | — | — |
| assemblage | `src/blocs/mccurdy/McCurdyLong.tsx`, `timing.ts` (GAP_MIN seulement) | `McCurdyLong` | `McCurdyLong` |
| miniature | `src/blocs/mccurdy/Miniature.tsx` | `McCurdyMiniature` | `McCurdyMiniature` |

Toutes ces compositions sont déjà déclarées dans `src/Root.tsx` avec des fichiers provisoires : remplace le contenu de TON fichier en gardant le nom exporté. Il y a **4 chapitres** : C1 (S01, S02, S03), C2 (S04, S05, S06, S07), C3 (S08, S09, S10), C4 (S11, S12, S13). Chaque décor exporte un `index.ts` dans son dossier ou s'ajoute à `src/blocs/mccurdy/decors/index.ts` / `objets/index.ts` : ces deux fichiers d'index sont PARTAGÉS, chaque agent n'y AJOUTE que ses propres lignes `export … from`, sans toucher aux autres.

**Chaque agent de brique écrit sa notice** `src/blocs/notices/<brique>.md` (API exacte, exemple, limites ; courte) et ajoute sa ligne à `src/blocs/CATALOGUE.md` (une ligne, sans réécrire le reste du fichier).

## Minutage (`src/blocs/mccurdy/timing.ts`)
- `VOIX` (phrases placées, avec `mots` minutés et `affiche`), `SHOTS` (S01…S13), `CHAPITRES` (C1…C4), `FIN_MARQUE`, `DURATION`, `motAt(id, i)`, `motDe(id, 'fragment')`, `finMot`, type `Cue`.
- **Aucun numéro d'image en dur** : tout suit SHOTS / VOIX / motAt / motDe. Exemples : `motDe('L02', 'détache')`, `motDe('L03', 'homme')`, `motDe('L07', 'pièce')`, `motDe('L12', 'béton')`.
- Seul l'assemblage modifie `timing.ts` (les silences `GAP_MIN`). Un chapitre qui a besoin de plus d'air le demande dans son rapport.

## Vérifier son travail (obligatoire) — et ménager le disque
- **Chaque lancement de Remotion laisse environ 0,5 Go dans le dossier temporaire** : regroupe tes images fixes dans UN lancement avec un script du genre de `out/blocs/tunnel/c1/stills.mjs` (il empaquette une fois, rend plusieurs images, puis supprime son empaquetage) ; recopie-le dans ton dossier `out/blocs/mccurdy/<toi>/` et adapte-le. Ne supprime rien d'autre dans le dossier temporaire.
- Une séquence : `npx remotion render src/index.ts <Composition> out/blocs/mccurdy/<dossier>/<nom>.mp4 --gl=angle --concurrency=2 --log=error`, puis une planche : `ffmpeg -y -v error -i <mp4> -vf "fps=4,scale=216:-1,tile=8x5" -frames:v 1 <planche>.png`. `--gl=angle` est obligatoire. Plusieurs agents rendent en même temps.
- REGARDE tes images (outil Read) et corrige ; deux itérations. Laisse une planche de synthèse `out/blocs/mccurdy/<ta brique ou ton chapitre>/planche.png`.
- Juger sans complaisance, comme un spectateur exigeant sur téléphone.
- Rapport final : court, factuel (chemins, API exacte avec les props, constantes exportées, limites connues). Il est lu par d'autres agents.

## Goûts de l'utilisateur (non négociables)
- **Jamais de personnage figé** : écrasement et étirement de 15 à 20 %, anticipation, rebonds amortis, suivi décalé, regards et clignements fréquents, petits effets (poussière, éclats, vapeur), caméra qui vit. Dans un groupe, chacun est décalé d'un temps. (Elmer embaumé est raide par nature : c'est tout ce qui l'entoure qui vit.)
- Personnages **simples**, grand visage pixel lisible, expressions par textures.
- **La lumière est le levier n° 1** : sources visibles, ombres longues et douces, ombrage des recoins, brume ou fumée colorée, halo, profondeur de champ en gros plan. Référence : « un film tourné dans un monde en blocs avec un shader pack », jamais « un jeu mobile ».
- Pas de plan « figurines » : en plan moyen le sujet occupe au moins 25 % de la largeur ; pas de masse sombre sans fonction ; pas de personnages qui se chevauchent ou se traversent ; rien d'enterré ni de flottant (sauf Elmer suspendu, voulu).
- Pas de trou de plus de 0,8 s sans voix NI mouvement NI son marquant.

## Organisation de l'écran (calques 2D par-dessus la 3D)
- Pastille de série « HISTOIRES VRAIES » en haut à gauche (y ≈ 130-200). Hook en haut pendant S01 (y ≈ 300-700). Filigrane de la chaîne : voir la règle de placement dans `src/blocs/marque/Filigrane.tsx` (ne rien poser d'important dans son coin).
- Sous-titres mot par mot : bande y ≈ 1180-1420. **Ni visage, ni Mondo, ni action principale dans cette bande** pendant que la voix parle (cadrer le sujet entre y ≈ 500 et 1150).
- Zones sûres : 120 px en haut, 350 px en bas, 140 px à droite.
- Un seul calque d'information par plan (celui du storyboard). Tout texte est vérifié lettre par lettre en taille téléphone (dans une police pixel, C, O, G, Q, E se confondent vite).

## Conventions de code (rappel du kit)
- Tout est une fonction pure du numéro d'image : pas de `Math.random`, pas de `Date`, pas d'animation par `useFrame`.
- `VoxelWorld` met les maillages en cache par grille : mémoriser la `Grid` au niveau du module et réutiliser la MÊME instance d'un plan à l'autre. Ne jamais reconstruire un maillage à chaque image : une structure qui grandit = un petit maillage par tronçon qui apparaît (méthode de `src/blocs/pyramide/decors/Pyramide.tsx`).
- Code et commentaires en français, TypeScript strict, composants React fonctionnels, style du projet.
- Polices installées : `@fontsource/pixelify-sans`, `silkscreen`, `press-start-2p`, `rubik`, `lilita-one`.
- **Ton code doit compiler à tout moment** (`npx tsc --noEmit -p .` avant chaque rendu) : tous les agents partagent le même projet, un fichier cassé bloque les rendus des autres. Si une erreur vient d'un fichier qui n'est pas à toi, attends une minute et réessaie ; ne corrige jamais le fichier d'un autre, signale-le dans ton rapport.

## Pièges connus
- ThreeCanvas + effets : image vide au premier rendu, corrigé par `AdvanceAfterEffects` dans `kit/Stage.tsx` (ne pas l'enlever).
- Mondo en décor : sans lampes locales et avec trop de halo, son bleu vire au violet sous une lumière chaude (voir `src/blocs/marque/banniere/`).
- Le minutage des mots est précis à ±0,1 s : caler les actions sur le début du mot, pas plus fin.
- Points faibles des vidéos précédentes à ne pas refaire : tiers bas de l'image vide, noir ou uni ; mur sans relief plein cadre ; « C » lu « O » ; plan figurines ; texture « moquette » ; milieu de vidéo trop calme ; sujets petits et haut placés.
- Sous Windows, `import '../habillage'` se résout sur `Habillage.tsx` : importer `'../habillage/index'`.
- Deux faces dans le même plan clignotent : décaler d'un bloc ou de quelques centimètres.
- La `TableStudio` et d'autres décors gardent des éléments même masqués : vérifier le cadre.
- Ne jamais faire `cd` dans un sous-dossier.
