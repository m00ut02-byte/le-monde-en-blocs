# Vidéo 5 « le pont de Londres déménagé dans le désert » — contrat commun des agents

## Le but
Un short vertical d'environ 43 s (1080×1920, 30 i/s) pour la chaîne **« Le Monde en Blocs »** (@lemondeenblocs), série **CHANTIERS** : « En 1968, un Américain a acheté le pont de Londres. » Tout est rendu en code (Remotion + Three.js) en **style blocs** (textures maison), éclairé comme un film. Ton : amusé, incrédule, « gros coup de bluff ». La vidéo 4 (`src/blocs/wombat/`) est le modèle technique le plus récent.

Documents à lire avant de travailler :
1. ce contrat ;
2. `src/blocs/pont/STORYBOARD.md` : le détail de chaque plan (L01 = plan S01, etc.). **Il fait foi pour ton plan**, sauf là où ce contrat dit autre chose ;
3. `src/blocs/CATALOGUE.md` : les briques existantes et leurs notices (`src/blocs/notices/`). **On réutilise et on étend, on ne refait pas** ;
4. `src/blocs/castor/CONTRAT.md` et `src/blocs/notices/kit.md` : le kit 3D (`src/blocs/kit/`), ses conventions et ses pièges ;
5. `src/blocs/pont/timing.ts` : le minutage (source unique de vérité).

## Décisions de l'utilisateur (elles priment sur tout)
- Sujet, texte et storyboard validés le 13/10/2026. Personne ne lui pose de question : chacun tranche et note ses choix dans son rapport.
- Mondo est **guide à 4 moments** : L01 (accroche), L04 (la question), L08 (pas d'eau), L11 (chute, il reste pour la fin de marque). Absent ailleurs. Brique `src/blocs/marque/guide/`, notice `src/blocs/notices/mondo.md`.
- Voix : ElevenLabs, prise faite et découpée (`public/blocs/pont/voix/L01…L11.wav`, `src/blocs/pont/voix.json`). **Ne jamais appeler ElevenLabs, ne jamais lire le fichier `.env`.**
- Fin de marque identique à chaque vidéo (module `src/blocs/marque`), posée par l'assemblage après le dernier plan.
- Gratuit et local : aucun téléchargement, aucun service en ligne, aucun paquet à installer.
- Vérification des faits légère : pas de source ni de précaution à l'écran ; s'en tenir aux textes du storyboard.

## La voix et les plans (un plan par phrase)
| Plan | Chap. | Voix (texte affiché) | Image, en une ligne | Mondo |
|---|---|---|---|---|
| S01 | C1 | L01 « En 1968, un Américain a acheté le pont de Londres. » | Londres dans la brume, le pont sur toute la largeur ; l'Américain plante la pancarte « VENDU » sur le parapet, bus rouge ; tampon « 1968 » | oui : pointe la pancarte |
| S02 | C1 | L02 « Il s'enfonçait dans la Tamise : la ville l'a mis en vente. » | De profil au ras de l'eau : le pont descend d'un cran par à-coups, règle sur une pile ; le gentleman accroche « À VENDRE » | |
| S03 | C1 | L03 « Prix : deux millions et demi de dollars. » | Poignée de main sur le parapet, valise de billets qui s'envolent, compteur « 2 460 000 $ » | |
| S04 | C2 | L04 « Mais comment emporter un pont de près de 300 mètres ? » | Grand recul, ligne de mesure « 283 M » ; l'Américain tire le pont à la corde : rien ; grand « ? » | oui : mesure le pont, hausse la lune |
| S05 | C2 | L05 « En pièces détachées : dix mille blocs de granit, chacun numéroté. » | Le pont se démonte bloc par bloc ; très gros plan sur un bloc numéroté au pinceau ; piles numérotées sur le quai ; compteur « 10 000 » | |
| S06 | C3 | L06 « Un cargo, le canal de Panama, puis des camions. » | Trois vignettes : cargo chargé de blocs ; globe avec trajet pointillé ; file de camions dans le désert | |
| S07 | C3 | L07 « En Arizona, on le remonte bloc par bloc, comme un puzzle géant. » | Désert : les arches se remontent dans l'ordre des numéros ; plan tenu à l'envers ; le bloc « 7 » se cale | |
| S08 | C4 | L08 « Petit problème : il est en plein désert. Pas une goutte d'eau dessous. » | Le pont fini posé sur du sable sec, cactus sous une arche, lézard ; l'Américain cherche l'eau ; « 0 GOUTTE » | oui : lune en visière, dépité |
| S09 | C4 | L09 « Alors on a creusé un canal, et fait venir l'eau sous le pont. » | Pelleteuses sous les arches, vanne, la vague bleue file sous le pont ; joie ; un bateau passe | |
| S10 | C5 | L10 « Trois ans plus tard, le pont de Londres enjambe un lac d'Arizona. » | Carte postale au couchant : pont gris, eau turquoise, palmiers, roche rouge ; tampon « 1971 » ; « LONDRES → ARIZONA » | |
| S11 | C5 | L11 « Un monument, au fond, c'est juste des blocs bien rangés. » | Gros plan sur un numéro encore peint, recul sur tout le pont dont les numéros apparaissent en vague | oui : clin d'œil, reste pour la fin |

Fil rouge : **les numéros blancs peints sur les blocs** (ils apparaissent en S05, voyagent en S06, guident le remontage en S07, reviennent en S11) et **le même pont** dans deux mondes opposés (Londres gris et brumeux, Arizona rouge et ensoleillé).

Hook à l'écran dès l'image 0 : **« IL A ACHETÉ LE PONT DE LONDRES »** en très gros (y ≈ 300-700).

## Le monde : axes, échelle (les MÊMES cotes pour tous les agents)
- 1 unité ≈ 1 mètre pour les personnages ; Y vers le haut ; +X = est, +Z = sud. Un personnage regarde +Z à yaw 0. L'humain mesure 1,9.
- **Le pont (triché, environ 1/7 du vrai en longueur)** : axe long = X, centré sur l'origine ; **longueur 40** (x de −20 à +20) ; **5 arches** en plein cintre surbaissé, la centrale un peu plus large ; **largeur du tablier 5** (z de −2,5 à +2,5) ; **dessus de la chaussée à y = 6** ; parapet plein de 0,6 de haut et 0,4 d'épaisseur de chaque côté ; 4 piles entre les arches ; lampadaires sur le parapet. **y = 0 est le pied visible des piles** (le niveau de la Tamise à Londres, le niveau du sable en Arizona) ; les piles descendent jusqu'à y = −3 pour qu'on puisse creuser dessous.
- **Bloc de parement** : 1,0 (long) × 0,5 (haut) × 0,5 : constante `BLOC = { l: 1, h: 0.5, p: 0.5 }` exportée par la brique « pont ». Granit gris clair, légèrement varié d'un bloc à l'autre. **Numéro peint en blanc** sur la face visible (chiffres pixel, lisibles en gros plan).
- **Londres** : eau à y = 0, quais à y = 1,5 de chaque côté (le pont arrive sur les rives à x = ±20). **Arizona** : sable à y = 0 partout au départ ; le canal creusé sous le pont a son fond à y = −2,5 et 30 de large (le long de Z, il passe SOUS le pont) ; l'eau monte jusqu'à y = −0,5.
- **Véhicules** : bus rouge à impériale 6 (long) × 2 (large) × 3,6 (haut) ; camion à plateau 8 × 2,4 × 2,6, portant un gros bloc numéroté de 2 × 1 × 1 ; cargo 34 × 8 ; pelleteuse 5 × 2,2 × 3 ; petit bateau 3 × 1,2.
- Looks : ceux du kit (`kit/saisons.ts`), à fondre avec `mixLook`. **Londres** : gris-bleu brumeux, soleil pâle bas qui perce, reflets sur l'eau, JAMAIS une bouillie grise (accents rouges : bus, cabine, pancarte). **Arizona** : les looks DESERT_* du kit, roche rouge, ciel bleu franc ; couchant doré pour S10.

## Goûts de l'utilisateur (non négociables)
- **Jamais de personnage figé** : écrasement et étirement de 15 à 20 %, anticipation, rebonds amortis, suivi décalé, regards et clignements fréquents, petits effets (poussière, éclats), caméra qui vit. Dans un groupe, chacun est décalé d'un temps.
- Personnages **simples**, grand visage pixel lisible, expressions par textures.
- **La lumière est le levier n° 1** : soleil bas, ombres longues et douces, ombrage des recoins, brume dorée, halo, profondeur de champ en gros plan. Référence : « un film tourné dans un monde en blocs avec un shader pack », jamais « un jeu mobile ».
- **Les trois risques de cette vidéo** : (1) le pont est un objet LARGE dans un cadre VERTICAL : le filmer de trois quarts, en enfilade ou en plongée, jamais en bande grise horizontale perdue au milieu de l'image ; le haut et le bas du cadre sont meublés (ciel et ville, eau avec reflets, quai, premier plan) ; (2) Londres gris et terne : voir « Looks » ; (3) mur de granit uni plein cadre : joints marqués, blocs variés, numéros, lumière rasante.
- Pas de plan « figurines » : en plan moyen le sujet occupe au moins 25 % de la largeur ; pas de masse sombre sans fonction ; pas de personnages qui se chevauchent ou se traversent ; rien d'enterré ni de flottant.
- Pas de trou de plus de 0,8 s sans voix NI mouvement NI son marquant.

## Organisation de l'écran (calques 2D par-dessus la 3D)
- Pastille de série « CHANTIERS » en haut à gauche (y ≈ 130-200). Hook en haut pendant S01 (y ≈ 300-700). Filigrane de la chaîne : voir la règle de placement dans `src/blocs/marque/Filigrane.tsx` (ne rien poser d'important dans son coin).
- Sous-titres mot par mot : bande y ≈ 1180-1420. **Ni visage, ni Mondo, ni action principale dans cette bande** pendant que la voix parle (cadrer le sujet entre y ≈ 500 et 1150).
- Zones sûres : 120 px en haut, 350 px en bas, 140 px à droite.
- Un seul calque d'information par plan (celui du storyboard). Tout texte est vérifié lettre par lettre en taille téléphone (dans une police pixel, C, O, G, Q, E se confondent vite).

## Minutage (`src/blocs/pont/timing.ts`)
- `VOIX` (phrases placées, avec `mots` minutés et `affiche`), `SHOTS` (S01…S11), `CHAPITRES` (C1…C5), `FIN_MARQUE`, `DURATION`, `motAt(id, i)`, `motDe(id, 'fragment')`, `finMot`, type `Cue`.
- **Aucun numéro d'image en dur** : tout suit SHOTS / VOIX / motAt / motDe. Exemples : `motDe('L01', '1968')`, `motDe('L04', '300')`, `motDe('L05', 'mille')`.
- Seul l'assemblage modifie `timing.ts` (les silences `GAP_MIN`). Un chapitre qui a besoin de plus d'air le demande dans son rapport.

## Qui fait quoi (ne touche qu'à TES fichiers ; n'édite jamais `src/Root.tsx`, `timing.ts`, ni le fichier d'un autre)
| Agent | Fichiers | Exports attendus (noms imposés) | Composition de test |
|---|---|---|---|
| pont | `src/blocs/pont/decors/Pont.tsx` (+ `decors/pont/*`) | `Pont` (prop `progres` 0…1 : 0 = rien, 1 = pont entier ; il se monte ou se démonte bloc par bloc, assise par assise, chaque bloc arrivant ou partant avec un petit mouvement ; prop `numeros` 0…1 : les numéros blancs apparaissent en vague ; prop `noyau` facultative ; lampadaires), `BLOC`, `BlocNumerote` (un bloc isolé avec son numéro, prop `n`, pour gros plans, camions, piles), `PileBlocs` (piles rangées de blocs numérotés pour le quai ou le chantier), `REPERES_PONT` (centre du tablier, parapets, piles, clés des arches, bloc vedette de S11), `positionBloc(i)` si utile aux chapitres | `PontTestPont` → `pont/tests/TestPont.tsx` |
| londres | `src/blocs/pont/decors/Londres.tsx` (+ `decors/londres/*`) | `Londres` (Tamise avec reflets, quais, silhouettes de la ville dans la brume, cabine ou accents rouges ; NE dessine PAS le pont : les chapitres posent `<Pont>` dedans), `BusRouge` (roule, rebondit, prop d'expression « grimace »), `LOOK_LONDRES`, `REPERES_LONDRES` (quais, caméras conseillées de S01, S02, S03, S04, S05) | `PontTestLondres` → `tests/TestLondres.tsx` (avec un pont bouche-trou gris aux cotes du contrat) |
| arizona | `src/blocs/pont/decors/Arizona.tsx` (+ `decors/arizona/*`) | `Arizona` (désert de roche rouge, mesas, cactus saguaro, lézard ; prop `creuse` 0…1 : le canal se creuse sous le pont ; prop `eau` 0…1 : l'eau arrive en vague le long du canal puis monte ; prop `cartePostale` : palmiers, eau turquoise, couchant ; route pour la file de camions), `LOOK_ARIZONA`, `LOOK_CARTE_POSTALE`, `REPERES_ARIZONA` (caméras conseillées de S06c, S07, S08, S09, S10, S11) ; NE dessine PAS le pont | `PontTestArizona` → `tests/TestArizona.tsx` (avec un pont bouche-trou) |
| humains | `src/blocs/persos/` (extension de l'humain, sans changer l'existant) | tenues `acheteur` (homme d'affaires américain de 1968 : costume clair, chapeau, large sourire), `gentleman` (Londonien en noir, chapeau melon, parapluie), `ouvrierChantier` (casque, chemise) ; gestes : planter une pancarte, se frotter les mains, serrer la main, tirer une corde sans succès (s'essouffle), peindre un numéro au pinceau, tenir un plan à l'envers puis le retourner, chercher puis caler un bloc, regarder par-dessus un parapet et se gratter la tête, sauter de joie, accrocher un écriteau | `PontTestHumains` → `tests/TestHumains.tsx` |
| objets | `src/blocs/pont/objets/*` (importer `…/objets/index`) | `Pancarte` (textes « VENDU », « À VENDRE », plantée ou accrochée, pop élastique), `Valise` (s'ouvre, billets verts en blocs qui s'envolent), `Cargo` (chargé de blocs numérotés, tangue, fume), `Camion` (plateau + bloc numéroté, roule, cahote), `Pelleteuse` (creuse, blocs de sable qui sautent), `Bateau`, `PlanChantier` (feuille bleue), `Pinceau`, `Vanne`, `TrajetGlobe` (le globe de `src/blocs/geo/` avec trajet pointillé Londres → Panama → Californie, progression 0…1) | `PontTestObjets` → `tests/TestObjets.tsx` |
| habillage | `src/blocs/pont/Habillage.tsx` + `pont/habillage/*` (en réutilisant `src/blocs/parachute/habillage/index` et `src/blocs/wombat/habillage/index` SANS les modifier) | `Habillage` (hook, pastille CHANTIERS, sous-titres, filigrane), `TEXTES`, `CompteurDollars` (« 2 460 000 $ »), `CompteurBlocs` (« 10 000 BLOCS »), `LigneMetres` réglée « 283 M », `TamponAnnee` (« 1968 », « 1971 »), étiquette « 0 GOUTTE », étiquette double « LONDRES → ARIZONA », grand « ? » | `PontTestHabillage` → `tests/TestHabillage.tsx` |
| sons | `audio/pont_sons.py`, `public/blocs/pont/son/*`, `src/blocs/pont/sons.json` | catalogue des sons + musique | — |
| chapitre Cn | `src/blocs/pont/chapitres/Cn.tsx` + `chapitres/cn/*` | `Cn` (f = image GLOBALE), `CUES_Cn` | `PontCn` (seul) et `PontCnHabille` (avec le calque global) |
| mixage | `audio/pont_mix.py`, `public/blocs/pont/mix.wav` | — | — |
| assemblage | `src/blocs/pont/PontLong.tsx`, `timing.ts` (GAP_MIN seulement) | `PontLong` | `PontLong` |
| miniature | `src/blocs/pont/Miniature.tsx` | `PontMiniature` | `PontMiniature` |

Toutes ces compositions sont déjà déclarées dans `src/Root.tsx` avec des fichiers provisoires : remplace le contenu de TON fichier en gardant le nom exporté.

**Chaque agent de brique écrit sa notice** `src/blocs/notices/<brique>.md` (API exacte, exemple, limites) et ajoute sa ligne à `src/blocs/CATALOGUE.md` (une ligne, sans réécrire le reste du fichier).

## Conventions de code (rappel du kit)
- Tout est une fonction pure du numéro d'image : pas de `Math.random`, pas de `Date`, pas d'animation par `useFrame`.
- `VoxelWorld` met les maillages en cache par grille : mémoriser la `Grid` au niveau du module et réutiliser la MÊME instance d'un plan à l'autre. Ne jamais reconstruire un maillage à chaque image : une structure qui grandit = un petit maillage par tronçon qui apparaît (méthode de `src/blocs/barrage/chapitres/c4/mondeAccelere.ts` et de `src/blocs/pyramide/decors/Pyramide.tsx`).
- Code et commentaires en français, TypeScript strict, composants React fonctionnels, style du projet.
- Polices installées : `@fontsource/pixelify-sans`, `silkscreen`, `press-start-2p`, `rubik`, `lilita-one`.
- **Ton code doit compiler à tout moment** (`npx tsc --noEmit -p .` avant chaque rendu) : tous les agents partagent le même projet, un fichier cassé bloque les rendus des autres. Si une erreur vient d'un fichier qui n'est pas à toi, attends une minute et réessaie ; ne corrige jamais le fichier d'un autre, signale-le dans ton rapport.

## Vérifier son travail (obligatoire)
- Une image : `npx remotion still src/index.ts <Composition> out/blocs/pont/<dossier>/<nom>.png --frame=<n> --gl=angle --log=error`, puis la REGARDER (outil Read) et corriger. `--gl=angle` est obligatoire.
- Une séquence : `npx remotion render src/index.ts <Composition> out/blocs/pont/<dossier>/<nom>.mp4 --gl=angle --concurrency=2 --log=error`, puis une planche : `ffmpeg -y -v error -i <mp4> -vf "fps=4,scale=216:-1,tile=6x4" -frames:v 1 <planche>.png`. Plusieurs agents rendent en même temps : `--concurrency=2`, et préférer les images fixes aux longues séquences.
- Range tes images de contrôle dans `out/blocs/pont/<ta brique>/`, et laisse une planche de synthèse `out/blocs/pont/<ta brique>/planche.png`.
- Juger sans complaisance, comme un spectateur exigeant sur téléphone ; au moins deux itérations sur ce que tu vois.
- Rapport final : factuel et précis (chemins exacts, API exacte avec les props, constantes exportées, images de contrôle, limites connues). Il est lu par d'autres agents.

## Pièges connus
- ThreeCanvas + effets : image vide au premier rendu, corrigé par `AdvanceAfterEffects` dans `kit/Stage.tsx` (ne pas l'enlever).
- Mondo en décor : sans lampes locales et avec trop de halo, son bleu vire au violet sous un soleil chaud (voir `src/blocs/marque/banniere/`).
- Le minutage des mots est précis à ±0,1 s : caler les lèvres et les actions sur le début du mot, pas plus fin.
- Points faibles des vidéos précédentes à ne pas refaire : tiers bas de l'image vide, noir ou uni ; mur sans relief plein cadre ; « C » lu « O » ; plan figurines ; texture « moquette » ; milieu de vidéo trop calme ; sujets petits et haut placés.
- Sous Windows, `import '../habillage'` se résout sur `Habillage.tsx` : importer `'../habillage/index'`.
- Deux faces dans le même plan clignotent : décaler d'un bloc ou de quelques centimètres.
- Ne jamais faire `cd` dans un sous-dossier.
