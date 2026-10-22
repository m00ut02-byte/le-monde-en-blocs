# Vidéo 4 « le wombat et ses cubes » — contrat commun des agents

## Le but
Un short vertical d'environ 41 s (1080×1920, 30 i/s) pour la chaîne **« Le Monde en Blocs »** (@lemondeenblocs), série **ANIMAUX** : « Le wombat est le seul animal au monde qui fait des crottes en cubes. » Tout est rendu en code (Remotion + Three.js) en **style blocs** (textures maison), éclairé comme un film. Ton : mignon et malicieux, **jamais sale**. La vidéo 3 (`src/blocs/parachute/`) est le modèle technique le plus récent.

Documents à lire avant de travailler :
1. ce contrat ;
2. `src/blocs/wombat/STORYBOARD.md` : le détail de chaque plan. **Il fait foi pour ton plan**, sauf là où ce contrat dit autre chose ;
3. `src/blocs/CATALOGUE.md` : les briques existantes et leurs notices (`src/blocs/notices/`). **On réutilise et on étend, on ne refait pas** ;
4. `src/blocs/castor/CONTRAT.md` et `src/blocs/notices/kit.md` : le kit 3D (`src/blocs/kit/`), ses conventions et ses pièges ;
5. `src/blocs/wombat/timing.ts` : le minutage (source unique de vérité).

## Décisions de l'utilisateur (elles priment sur tout)
- Sujet, texte et storyboard validés le 13/10/2026. Personne ne lui pose de question : chacun tranche et note ses choix dans son rapport.
- Mondo est **guide à 4 moments** : L01 (accroche), L05 (la question), L09 (il presse le tube), L11 (chute, il reste pour la fin de marque). Absent ailleurs. Brique `src/blocs/marque/guide/`, notice `src/blocs/notices/mondo.md`.
- Voix : ElevenLabs, prise faite et découpée (`public/blocs/wombat/voix/L01…L11.wav`, `src/blocs/wombat/voix.json`). **Ne jamais appeler ElevenLabs, ne jamais lire le fichier `.env`.**
- Fin de marque identique à chaque vidéo (module `src/blocs/marque`), posée par l'assemblage après le dernier plan.
- Gratuit et local : aucun téléchargement, aucun service en ligne, aucun paquet à installer.
- Vérification des faits légère : pas de source ni de précaution à l'écran ; s'en tenir aux textes du storyboard.

## La voix et les plans (un plan par phrase)
| Plan | Chap. | Voix (texte affiché) | Image, en une ligne | Mondo |
|---|---|---|---|---|
| S01 | C1 | L01 « Le wombat est le seul animal au monde qui fait des crottes en cubes. » | Gros plan au crépuscule : le wombat mâchonne, trois cubes alignés sur une pierre derrière lui, un quatrième apparaît (« pop »), air innocent | oui : pointe les cubes, rit |
| S02 | C1 | L02 « De vrais cubes : près de 100 par jour. » | Un cube tourne comme en vitrine (règle « 2 CM »), puis recul sur le sentier couvert de cubes, compteur « ≈ 100 PAR JOUR » | |
| S03 | C2 | L03 « Il les pose en hauteur, sur des pierres et des souches. » | Nuit de lune : il trottine, grimpe sur une souche, « pop », redescend ; étiquettes « PIERRE », « SOUCHE » | |
| S04 | C2 | L04 « Sans doute pour marquer son territoire : un cube, ça ne roule pas. » | Écran en deux sur une pierre bombée : la boulette ronde roule et tombe, le cube reste ; un second wombat renifle et repart ; « NE ROULE PAS » | |
| S05 | C3 | L05 « Mais comment fabriquer des coins avec un tuyau rond ? » | Studio : un tuyau rond d'où sort une pâte ronde, grand « ? », wombat perplexe | oui : dessine un rond puis un carré |
| S06 | C3 | L06 « On a longtemps cru à une sortie carrée. Raté : elle est ronde. » | Tableau : schéma naïf « SORTIE CARRÉE ? », tampon rouge « RATÉ », le carré devient rond, wombat gêné | |
| S07 | C4 | L07 « Le secret est dans son intestin : 10 mètres de long. » | Planche en coupe : le tube en serpentin s'allume, ligne de mesure « 10 MÈTRES », déplié à côté d'un autobus | |
| S08 | C4 | L08 « Vers la fin, ses parois sont dures ici, souples là. » | Coupe ronde du tube face à nous : deux zones DURES, deux SOUPLES, qu'un curseur enfonce | |
| S09 | C4 | L09 « À chaque contraction, les zones dures sculptent les coins. » | La pâte ronde devient carrée à chaque pression, le cube sort (« pop ») ; « CONTRACTION → COIN » | oui : il presse le tube de sa lune |
| S10 | C5 | L10 « La découverte a reçu un prix : celui de la science qui fait rire, puis réfléchir. » | La chercheuse reçoit un trophée au cube, rit puis réfléchit ; le wombat applaudit | |
| S11 | C5 | L11 « Dans la nature aussi, quelqu'un fabrique des blocs. » | Aube : le sentier jalonné de cubes, il pose le dernier, bâille, rentre au terrier | oui : clin d'œil, reste pour la fin |

Fil rouge : **le « pop » du cube qui apparaît** (leitmotiv sonore et visuel : le cube surgit avec un petit rebond élastique) et **la rangée de cubes sur la pierre plate** (image 0 et dernière image se répondent).

Hook à l'écran dès l'image 0 : **« CET ANIMAL FAIT DES CUBES »** en très gros (y ≈ 300-700).

## Bon goût (non négociable)
- Les crottes sont de **petits cubes bruns NETS**, propres, comme des blocs de jeu (brun chocolat chaud, arêtes franches, un reflet). Aucune mouche, aucune fumée d'odeur, aucune matière molle, aucun bruit douteux.
- **On ne voit jamais l'animal en train de les faire** : le cube apparaît derrière lui avec le « pop » pendant qu'il regarde ailleurs d'un air innocent. Jamais de gros plan sur son arrière-train.
- L'intestin est un **schéma** : un tube rose pâle stylisé en blocs, façon planche d'école ou maquette de studio, sans aucun réalisme anatomique. La « pâte » dans le tube est du même brun net que les cubes.
- Textes à l'écran : exactement ceux du storyboard. Le mot « crottes » n'est écrit que dans les sous-titres.

## Le monde : axes, échelle (les MÊMES cotes pour tous les agents)
- 1 unité ≈ 1 mètre ; Y vers le haut ; +X = est, +Z = sud. Un personnage regarde +Z à yaw 0. L'humain mesure 1,9.
- **Wombat à taille 1** : 1,1 de long, 0,7 de haut au garrot, 0,6 de large ; pivot au sol sous le milieu du corps.
- **Cube** : 0,15 de côté (triché, environ sept fois le vrai, pour qu'il se lise) : constante `COTE_CUBE = 0.15` exportée par la brique « cubes ». Une pile = 3 ou 4 cubes un peu de travers.
- **Piédestaux du bush** : pierre plate (dessus à y ≈ 0,35, au moins 0,9 × 0,5) et souche (dessus à y ≈ 0,45, diamètre 0,6) : le wombat y pose les pattes avant sans grimper dessus entièrement.
- Australie du sud-est : eucalyptus (troncs clairs, feuillage gris-vert), herbe sèche blonde, terre ocre, pierres grises ; pas de kangourou ni de koala (le wombat est seul en vedette), pas de désert rouge.
- Looks : ceux du kit (`kit/saisons.ts`), à fondre avec `mixLook` : crépuscule doré (S01, S02), nuit de lune claire et bleutée mais LISIBLE (S03, S04), studio (S05 à S09), aube (S11).

## Goûts de l'utilisateur (non négociables)
- **Jamais de personnage figé** : écrasement et étirement de 15 à 20 %, anticipation, rebonds amortis, suivi décalé, regards et clignements fréquents, petits effets (poussière, éclats), caméra qui vit. Dans un groupe, chacun est décalé d'un temps.
- Personnages **simples**, grand visage pixel lisible, expressions par textures.
- **La lumière est le levier n° 1** : soleil bas, ombres longues et douces, ombrage des recoins, brume dorée, halo, profondeur de champ en gros plan. Référence : « un film tourné dans un monde en blocs avec un shader pack », jamais « un jeu mobile ».
- **Contre le bas d'image vide et la nuit illisible** (les deux risques de cette vidéo) : le sujet et ses cubes occupent le centre, une touffe d'herbe, une pierre ou un cube au premier plan meuble le bas du cadre ; la nuit est bleutée et claire, avec une lune qui découpe les silhouettes, jamais une masse sombre. En studio : fond en dégradé, objet à au moins 40 % de la largeur.
- Pas de plan « figurines » : en plan moyen le sujet occupe au moins 25 % de la largeur ; pas de masse sombre sans fonction ; pas de personnages qui se chevauchent ou se traversent ; rien d'enterré ni de flottant.
- Pas de trou de plus de 0,8 s sans voix NI mouvement NI son marquant.

## Organisation de l'écran (calques 2D par-dessus la 3D)
- Pastille de série « ANIMAUX » en haut à gauche (y ≈ 130-200). Hook en haut pendant S01 (y ≈ 300-700). Filigrane de la chaîne : voir la règle de placement dans `src/blocs/marque/Filigrane.tsx` (ne rien poser d'important dans son coin).
- Sous-titres mot par mot : bande y ≈ 1180-1420. **Ni visage, ni Mondo, ni action principale dans cette bande** pendant que la voix parle (cadrer le sujet entre y ≈ 500 et 1150).
- Zones sûres : 120 px en haut, 350 px en bas, 140 px à droite.
- Un seul calque d'information par plan (celui du storyboard). Tout texte est vérifié lettre par lettre en taille téléphone (dans une police pixel, C, O, G, Q, E se confondent vite).

## Minutage (`src/blocs/wombat/timing.ts`)
- `VOIX` (phrases placées, avec `mots` minutés et `affiche`), `SHOTS` (S01…S11), `CHAPITRES` (C1…C5), `FIN_MARQUE`, `DURATION`, `motAt(id, i)`, `motDe(id, 'fragment')`, `finMot`, type `Cue`.
- **Aucun numéro d'image en dur** : tout suit SHOTS / VOIX / motAt / motDe. Les nombres sont affichés en chiffres : `motDe('L02', '100')`, `motDe('L07', '10')`.
- Seul l'assemblage modifie `timing.ts` (les silences `GAP_MIN`). Un chapitre qui a besoin de plus d'air le demande dans son rapport.

## Qui fait quoi (ne touche qu'à TES fichiers ; n'édite jamais `src/Root.tsx`, `timing.ts`, ni le fichier d'un autre)
| Agent | Fichiers | Exports attendus (noms imposés) | Composition de test |
|---|---|---|---|
| wombat | `src/blocs/persos/Wombat.tsx` (+ `persos/wombat/*`) | `Wombat` (actions : repos, mâchonne, trottine en se dandinant, pose les pattes avant sur un piédestal puis redescend, air innocent + regard par-dessus l'épaule, regard caméra, renifle, perplexe, gêné, applaudit assis, bâille, rentre au terrier ; prop `coupe` : version « planche en coupe » de profil, corps translucide), `deplacementWombat`, `reperesWombat` (dont le point où apparaît le cube derrière lui) | `WombatTestWombat` → `wombat/tests/TestWombat.tsx` |
| bush | `src/blocs/wombat/decors/Bush.tsx` (+ `decors/bush/*`) | `Bush` + `REPERES_BUSH` (pierre plate vedette, souche, pierre bombée de S04, sentier jalonné de piédestaux, terrier, caméras conseillées de S01, S02, S03, S04, S11), looks `crepuscule`, `nuit`, `aube` | `WombatTestBush` → `tests/TestBush.tsx` |
| cubes | `src/blocs/wombat/objets/*` | `COTE_CUBE`, `Cube` (pop d'apparition élastique, prop 0…1), `PileCubes`, `Boulette` (ronde, qui roule), `TuyauRond` (studio, pâte ronde qui sort), `IntestinSerpentin` (tube replié qui s'allume, dépliable 0…1), `CoupeIntestin` (coupe ronde face caméra : zones dures et souples, enfoncement par zone, contraction 0…1, forme de la pâte de ronde à carrée 0…1, cube qui sort), `Trophee`, `TableauSchema` (schéma naïf, carré → rond), `Autobus` (silhouette simple pour l'échelle), + repères | `WombatTestObjets` → `tests/TestObjets.tsx` |
| habillage | `src/blocs/wombat/Habillage.tsx` + `wombat/habillage/*` (en réutilisant `src/blocs/parachute/habillage/index` SANS le modifier) | `Habillage` (hook, pastille ANIMAUX, sous-titres, filigrane), `TEXTES`, `CompteurCubes` (« ≈ 100 » + « PAR JOUR »), `RegleCm` (« 2 CM »), `LigneMetres` (« 10 MÈTRES »), + réexport des calques réutilisés (étiquette, tampon « RATÉ », flèches, « ? ») | `WombatTestHabillage` → `tests/TestHabillage.tsx` |
| sons | `audio/wombat_sons.py`, `public/blocs/wombat/son/*`, `src/blocs/wombat/sons.json` | catalogue des sons + musique | — |
| chapitre Cn | `src/blocs/wombat/chapitres/Cn.tsx` + `chapitres/cn/*` | `Cn` (f = image GLOBALE), `CUES_Cn` | `WombatCn` (seul) et `WombatCnHabille` (avec le calque global) |
| mixage | `audio/wombat_mix.py`, `public/blocs/wombat/mix.wav` | — | — |
| assemblage | `src/blocs/wombat/WombatLong.tsx`, `timing.ts` (GAP_MIN seulement) | `WombatLong` | `WombatLong` |
| miniature | `src/blocs/wombat/Miniature.tsx` | `WombatMiniature` | `WombatMiniature` |

Toutes ces compositions sont déjà déclarées dans `src/Root.tsx` avec des fichiers provisoires : remplace le contenu de TON fichier en gardant le nom exporté.

**Chaque agent de brique écrit sa notice** `src/blocs/notices/<brique>.md` (API exacte, exemple, limites) et ajoute sa ligne à `src/blocs/CATALOGUE.md` (une ligne, sans réécrire le reste du fichier).

## Conventions de code (rappel du kit)
- Tout est une fonction pure du numéro d'image : pas de `Math.random`, pas de `Date`, pas d'animation par `useFrame`.
- `VoxelWorld` met les maillages en cache par grille : mémoriser la `Grid` au niveau du module et réutiliser la MÊME instance d'un plan à l'autre. Ne jamais reconstruire un maillage à chaque image : une structure qui grandit = un petit maillage par tronçon qui apparaît (méthode de `src/blocs/barrage/chapitres/c4/mondeAccelere.ts`).
- Code et commentaires en français, TypeScript strict, composants React fonctionnels, style du projet.
- Polices installées : `@fontsource/pixelify-sans`, `silkscreen`, `press-start-2p`, `rubik`, `lilita-one`.
- **Ton code doit compiler à tout moment** (`npx tsc --noEmit -p .` avant chaque rendu) : tous les agents partagent le même projet, un fichier cassé bloque les rendus des autres. Si une erreur vient d'un fichier qui n'est pas à toi, attends une minute et réessaie ; ne corrige jamais le fichier d'un autre, signale-le dans ton rapport.

## Vérifier son travail (obligatoire)
- Une image : `npx remotion still src/index.ts <Composition> out/blocs/wombat/<dossier>/<nom>.png --frame=<n> --gl=angle --log=error`, puis la REGARDER (outil Read) et corriger. `--gl=angle` est obligatoire.
- Une séquence : `npx remotion render src/index.ts <Composition> out/blocs/wombat/<dossier>/<nom>.mp4 --gl=angle --concurrency=2 --log=error`, puis une planche : `ffmpeg -y -v error -i <mp4> -vf "fps=4,scale=216:-1,tile=6x4" -frames:v 1 <planche>.png`. Plusieurs agents rendent en même temps : `--concurrency=2`, et préférer les images fixes aux longues séquences.
- Range tes images de contrôle dans `out/blocs/wombat/<ta brique>/`.
- Juger sans complaisance, comme un spectateur exigeant sur téléphone ; au moins deux itérations sur ce que tu vois.
- Rapport final : factuel et précis (chemins exacts, API exacte avec les props, constantes exportées, images de contrôle, limites connues). Il est lu par d'autres agents.

## Pièges connus
- ThreeCanvas + effets : image vide au premier rendu, corrigé par `AdvanceAfterEffects` dans `kit/Stage.tsx` (ne pas l'enlever).
- Mondo en décor : sans lampes locales et avec trop de halo, son bleu vire au violet sous un soleil chaud (voir `src/blocs/marque/banniere/`).
- Le minutage des mots est précis à ±0,1 s : caler les lèvres et les actions sur le début du mot, pas plus fin.
- Points faibles des vidéos 1 et 2 à ne pas refaire : tiers bas de l'image vide, noir ou uni ; mur sans relief plein cadre ; « C » lu « O » ; plan figurines ; texture « moquette » ; milieu de vidéo trop calme.
- Sous Windows, `import '../habillage'` se résout sur `Habillage.tsx` : importer `'../habillage/index'`.
- Deux faces dans le même plan clignotent : décaler d'un bloc ou de quelques centimètres.
- Ne jamais faire `cd` dans un sous-dossier.
