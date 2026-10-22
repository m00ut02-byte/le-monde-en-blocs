# Vidéo 2 « la Grande Pyramide » — contrat commun des agents

## Le but
Un short vertical d'environ 42 s (1080×1920, 30 i/s) pour la chaîne **« Le Monde en Blocs »** (@lemondeenblocs), premier épisode de la série **CHANTIERS** : « La Grande Pyramide, c'est environ un bloc posé toutes les deux minutes. » Tout est rendu en code (Remotion + Three.js) en **style blocs** (textures maison), éclairé comme un film. La vidéo 1 (castors, `src/blocs/barrage/`) sert de modèle technique ; **le niveau doit être au-dessus, partout** : c'est la première vidéo où la mascotte Mondo guide le spectateur dans les scènes.

Documents à lire avant de travailler :
1. ce contrat ;
2. `src/blocs/pyramide/STORYBOARD.md` : le détail de CHAQUE plan (image, cadrages, calques, ce que fait Mondo), les notes du conseiller historique. **Il fait foi pour ton plan**, sauf là où ce contrat dit autre chose ;
3. `src/blocs/castor/CONTRAT.md` : le kit 3D (`src/blocs/kit/`), ses conventions et ses pièges ;
4. `src/blocs/pyramide/INVENTAIRE_KIT.md` : ce qui existe déjà et ce qui manque ;
5. `src/blocs/pyramide/timing.ts` : le minutage (source unique de vérité).

## Décisions de l'utilisateur (elles priment sur tout)
- Sujet et storyboard validés. L'utilisateur a demandé d'enchaîner jusqu'à la vidéo finale sans s'arrêter : personne ne lui pose de question, chacun tranche et note ses choix dans son rapport.
- Mondo est **guide à 4 moments** : L01 (accroche), L07 (bascule), L08 (il fait l'expérience), L11 (chute). Absent ailleurs.
- Voix : ElevenLabs, prise faite (`public/blocs/pyramide/voix_eleven/narration.mp3`), découpée (`public/blocs/pyramide/voix/L01…L11.wav`, `src/blocs/pyramide/voix.json`). **Ne jamais appeler ElevenLabs, ne jamais lire le fichier `.env`.**
- Fin de marque identique à chaque vidéo (module `src/blocs/marque` : `FinDeVideo`, `CUES_FIN`, voix `public/blocs/marque/voix/a_demain.mp3`), posée par l'assemblage après le dernier plan. Pas d'intro, pas d'appel à s'abonner récité.
- Gratuit et local pour tout le reste : aucun téléchargement, aucun service en ligne, aucun paquet à installer.

## La voix et les plans (un plan par phrase)
| Plan | Chap. | Voix (texte affiché) | Image, en une ligne | Mondo |
|---|---|---|---|---|
| S01 | C1 | L01 « La Grande Pyramide, c'est environ un bloc posé toutes les 2 minutes. » | Sur l'assise de travail à l'aube : un bloc glisse de son traîneau dans le logement vide de la rangée (« toc »), puis recul : la pyramide en chantier | oui : montre le logement, rebondit à l'impact |
| S02 | C1 | L02 « En comptant 10 heures par jour, tous les jours. » | Travelling le long de la rangée : trois équipes, trois blocs, trois « toc » réguliers ; badge « HYPOTHÈSE DE CALCUL » | |
| S03 | C2 | L03 « Pendant une vingtaine d'années, selon la tradition. » | Grand recul, accéléré : la pyramide monte assise par assise dans son contour pointillé, compteur 0 → 20 ans, puis le ravalement du sommet vers la base | |
| S04 | C2 | L04 « Fais le compte : environ 2,3 millions de blocs. » | Dézoom par bonds, d'un seul cube à la pyramide entière ; compteur de blocs jusqu'à « ≈ 2 300 000 » | |
| S05 | C3 | L05 « Sans fer ni chariot à roues : du cuivre, de la pierre, du bois. » | La carrière : ciseau de cuivre et maillet de bois, pic de pierre, levier de bois ; « notre bloc » se décolle | |
| S06 | C3 | L06 « 2 à 3 tonnes le bloc, en moyenne. » | Un ouvrier seul pousse le bloc : ses pieds patinent, joue écrasée contre la pierre ; étiquette « 2 À 3 TONNES » | |
| S07 | C3 | L07 « Alors, comment tenir ce rythme ? Une carrière juste à côté. » | Le bloc part sur son traîneau ; la caméra sort de la fosse : la pyramide en chantier est juste là | oui : pose la question, sa lune entraîne la caméra |
| S08 | C4 | L08 « Peut-être en mouillant le sable : en labo, l'effort est divisé par deux, environ. » | Maquette de labo (look studio) : mini-traîneau à sec, puis sur sable humide ; « EFFORT ÷ 2 ENVIRON » puis « SUR LE CHANTIER : PAS PROUVÉ » | oui : il tire lui-même avec sa lune |
| S09 | C4 | L09 « Et des bras : de quelques milliers à 20 000 hommes. » | Des mains sur une corde, recul le long de la file de haleurs, foule devinée à contre-jour | |
| S10 | C5 | L10 « Des Égyptiens mobilisés et nourris, pas des esclaves. » | Plan rapproché sur l'ouvrier de tête : on lui tend pain et jarre, il boit, regard fier vers la caméra | |
| S11 | C5 | L11 « Qui tirait les blocs ? On le sait. Comment ils montaient ? On en débat encore. » | Le bloc arrive au pied ; la caméra remonte l'arête jusqu'en haut : le logement vide, silence, un « ? » | oui : hausse la lune, se penche sur le trou |

Fil rouge : **le « toc » du bloc qui se cale** (leitmotiv sonore et visuel : écrasement, rebond, poussière), **« notre bloc »** (un ton plus clair, cadre de visée) suivi de la carrière au pied de la pyramide, et **le logement vide** de l'image 0 qu'on retrouve, toujours vide, à la dernière image.

Hook à l'écran dès l'image 0 : **« 1 BLOC TOUTES LES 2 MINUTES »** en très gros, avec un petit « ENVIRON » au-dessus (pas de signe « ≈ » dans le hook).

## Justesse historique (non négociable : la vidéo a été vérifiée phrase par phrase)
- **Jamais à l'image** : Sphinx, autres grandes pyramides, chameaux, chevaux ou tout autre animal, roues, chariots, poulies, outils en fer ou en acier (le cuivre est orangé-rosé et ne fait PAS d'étincelle sur la pierre), fouets, gardes, chaînes, dunes (le plateau est de la roche claire avec du sable en plaques), Nil ou port lisibles, pointe dorée au sommet, palmiers sur le plateau.
- **Aucune rampe adossée à la pyramide**, aucune corde montante, aucun système de levage : c'est précisément ce dont « on débat encore ». La seule pente dessinée est la piste de déblais qui sort de la fosse de la carrière.
- **Le parement** (calcaire blanc cassé) se pose AVEC chaque assise, encore brut : la pyramide en chantier a des flancs en gradins blanc cassé rugueux et un dessus beige ; à la fin, le RAVALEMENT descend du sommet vers la base et les gradins deviennent des faces lisses. Pyramide achevée : quatre faces lisses blanc cassé à joints fins, sommet de la même pierre.
- **Les ouvriers** : peau brune, torse nu, pagne court de lin blanc, cheveux noirs courts, pieds nus. Jamais de coiffe rayée de pharaon, de turban, de tunique longue ni de sandales. Ils se donnent la cadence eux-mêmes (« ho… hisse »). Jamais moins de 8 haleurs par bloc (12 dans une pente), dont 3 ou 4 détaillés, les autres en silhouettes.
- **Personne ne verse d'eau** sur la piste du chantier : le sable mouillé n'existe que dans la maquette de laboratoire (S08), avec quelques gouttes seulement (trop d'eau freine).
- **Outils de la carrière** (calcaire tendre) : ciseau de cuivre frappé au maillet de bois, pic à tête de pierre sombre qui entaille la saignée à coups secs (pas la grosse boule abattue à deux mains : c'est le geste du granit), leviers de bois.
- **Nourriture** : gros pains coniques (cuits dans des moules en cloche), jarre ovoïde de terre cuite rouge-brun, sans anse. L'eau est bue, jamais versée.
- **Textes à l'écran** : exactement ceux du storyboard. Jamais « 7 J / 7 », jamais de date unique (« IL Y A PLUS DE 4 500 ANS »), jamais « 1 cube = 1 bloc ». Étiquette de S09 : « QUELQUES MILLIERS À 20 000 HOMMES », surtitre « ESTIMATION ». Les compteurs suivent la vraie pyramide, pas le nombre de cubes du modèle.
- En cas de doute sur un détail d'époque : ne pas le montrer.

## Le monde : axes, échelle, gabarit
- 1 bloc = 1 unité ≈ 1 mètre ; Y vers le haut ; **+X = est, +Z = sud, le nord est vers −Z**. Un personnage regarde +Z à yaw 0. L'humain mesure 1,9 ; Mondo en taille 1 fait 1,5 de diamètre.
- **Le soleil passe au sud** (`soleil(azimut, hauteur)` de `kit/saisons.ts` : azimut 0 = plein sud, 90 = est, −90 = ouest), toujours bas. Les grands reculs se font depuis le sud (caméra en +Z, qui regarde vers −Z) : l'ombre de la pyramide tombe derrière elle.
- **Une seule échelle** : la pyramide est centrée à l'origine, base à y = 0, **côté 240**, hauteur = 0,64 × côté (pente d'environ 52° : 5 cubes de montée pour 4 de retrait, environ 150 assises). Un bloc de pierre = un cube d'une unité. À cette échelle un humain est minuscule dans les grands reculs : on n'y met que des silhouettes de 2 ou 3 pavés.
- La carrière est au SUD de la pyramide, tout près (sa position exacte est exportée par l'agent plateau).
- Looks du désert (`kit/saisons.ts`) : `DESERT_AUBE`, `DESERT_JOUR`, `DESERT_SOIR`, `DESERT_CREPUSCULE` ; à fondre avec `mixLook`. Blocs du kit : `B.calcaire` (beige : cœur et roche), `B.calcaireClair` (blanc cassé : parement brut, notre bloc), `B.sableMouille`, plus `B.sand`, `B.gravel`, `B.stone`, `B.log`. Un agent affine ces looks et ces tuiles en ce moment : leurs NOMS ne changeront pas.

## Goûts de l'utilisateur (non négociables)
- **Jamais de personnage figé** : écrasement et étirement de 15 à 20 %, anticipation, rebonds amortis, suivi décalé, regards et clignements fréquents, petits effets (poussière, éclats), caméra qui vit. Dans un groupe, chacun est décalé d'un temps.
- Personnages **simples**, grand visage pixel lisible, expressions par textures.
- **La lumière est le levier n° 1** : soleil bas, ombres longues et douces, ombrage des recoins, brume dorée, halo, profondeur de champ en gros plan. Référence : « un film tourné dans un monde en blocs avec un shader pack », jamais « un jeu mobile ».
- **Contre le beige sur beige** (le risque n° 1 de cette vidéo) : toujours une face au soleil et une face à l'ombre, des ombres portées qui strient le sol, du ciel dans le cadre, deux tuiles mélangées (pas d'effet moquette), jamais un plein cadre de sable ou de mur uni.
- Pas de plan « figurines » : en plan moyen le sujet occupe au moins 25 % de la largeur ; pas de masse sombre sans fonction ; pas de personnages qui se chevauchent ou se traversent ; rien d'enterré ni de flottant.
- Pas de trou de plus de 0,8 s sans voix NI mouvement NI son marquant.

## Organisation de l'écran (calques 2D par-dessus la 3D)
- Pastille de série « CHANTIERS » en haut à gauche (y ≈ 130-200). Hook en haut pendant S01 (y ≈ 300-700). Filigrane de la chaîne : voir la règle de placement dans `src/blocs/marque/Filigrane.tsx` (ne rien poser d'important dans son coin).
- Sous-titres mot par mot : bande y ≈ 1180-1420. **Ni visage, ni Mondo, ni action principale dans cette bande** pendant que la voix parle (cadrer le sujet entre y ≈ 500 et 1150).
- Zones sûres : 120 px en haut, 350 px en bas, 140 px à droite.
- Un seul calque d'information par plan (celui du storyboard). Tout texte est vérifié lettre par lettre en taille téléphone (dans une police pixel, C, O, G, Q, E se confondent vite).

## Minutage (`src/blocs/pyramide/timing.ts`)
- `VOIX` (phrases placées, avec `mots` minutés et `affiche`), `SHOTS` (S01…S11), `CHAPITRES` (C1…C5), `FIN_MARQUE`, `DURATION`, `motAt(id, i)`, `motDe(id, 'fragment')` (image du mot qui contient ce fragment), `finMot`, type `Cue`.
- **Aucun numéro d'image en dur** : tout suit SHOTS / VOIX / motAt / motDe. Une action « sur un mot » est calée avec `motDe`.
- Seul l'assemblage modifie `timing.ts` (les silences `GAP_MIN`). Un chapitre qui a besoin de plus d'air le demande dans son rapport (phrase, nombre d'images, pourquoi).

## Qui fait quoi (ne touche qu'à TES fichiers ; n'édite jamais `src/Root.tsx`, `timing.ts`, ni le fichier d'un autre)
| Agent | Fichiers | Exports attendus (noms imposés) | Composition de test |
|---|---|---|---|
| kit désert | `src/blocs/kit/*` (ajouter, améliorer ; ne rien renommer ni supprimer) | looks `DESERT_*`, blocs `B.calcaire`, `B.calcaireClair`, `B.sableMouille` (déjà posés en premier jet) | `PyramideTestKit` → `pyramide/tests/TestKit.tsx` |
| pyramide | `src/blocs/pyramide/decors/Pyramide.tsx` + `decors/pyramide/*` | `GABARIT`, `Pyramide`, `ContourPointille`, `AssiseTravail`, `REPERES_ASSISE`, `loiMontee` | `PyramideTestPyramide` → `tests/TestPyramide.tsx` |
| plateau | `src/blocs/pyramide/decors/Plateau.tsx`, `Carriere.tsx`, `Labo.tsx` + `decors/plateau/*` | `Plateau`, `REPERES_PLATEAU`, `Carriere`, `REPERES_CARRIERE`, `Labo`, `REPERES_LABO` | `PyramideTestPlateau` → `tests/TestPlateau.tsx` |
| ouvrier | `src/blocs/persos/*` (API existante conservée) | `Humain` avec `tenue: 'ouvrier'` et les nouvelles actions, `Silhouette`, `FileSilhouettes` (`persos/Silhouettes.tsx`) | `PyramideTestOuvrier` → `tests/TestOuvrier.tsx` |
| objets | `src/blocs/pyramide/objets/*` (sauf `Convoi.tsx`) | `BlocPierre`, `Traineau`, `Corde`, `Poussiere`, `Eclats`, `Gouttes`, `PanierPains` | `PyramideTestObjets` → `tests/TestObjets.tsx` |
| convoi | `src/blocs/pyramide/objets/Convoi.tsx` + `objets/convoi/*` | `Convoi`, `aCoupsConvoi`, `reperesConvoi` | `PyramideTestConvoi` → `tests/TestConvoi.tsx` |
| Mondo guide | `src/blocs/marque/guide/*` + lignes d'export ajoutées à `src/blocs/marque/index.ts` | `MondoGuide`, `bouchesVoix`, `pointerVers`, `ancreEcran` | `PyramideTestMondo` → `tests/TestMondo.tsx` |
| habillage | `src/blocs/pyramide/Habillage.tsx` + `pyramide/habillage/*` | `Habillage`, `CompteurBlocs`, `CadreVisee`, `EtiquetteDouble`, `BadgeTexte` | `PyramideTestHabillage` → `tests/TestHabillage.tsx` |
| sons | `audio/pyramide_sons.py`, `public/blocs/pyramide/son/*`, `src/blocs/pyramide/sons.json` | catalogue des sons + musique | — |
| chapitre Cn | `src/blocs/pyramide/chapitres/Cn.tsx` + `chapitres/cn/*` | `Cn` (f = image GLOBALE), `CUES_Cn` | `PyramideCn` (seul) et `PyramideCnHabille` (avec le calque global) |
| mixage | `audio/pyramide_mix.py`, `public/blocs/pyramide/mix.wav` | — | — |
| assemblage | `src/blocs/pyramide/PyramideLong.tsx`, `timing.ts` (GAP_MIN seulement) | `PyramideLong` | `PyramideLong` |
| miniature | `src/blocs/pyramide/Miniature.tsx` | `PyramideMiniature` | `PyramideMiniature` |

Toutes ces compositions sont déjà déclarées dans `src/Root.tsx` avec des fichiers provisoires : remplace le contenu de TON fichier en gardant le nom exporté.

## Conventions de code (rappel du kit)
- Tout est une fonction pure du numéro d'image : pas de `Math.random`, pas de `Date`, pas d'animation par `useFrame`.
- `VoxelWorld` met les maillages en cache par grille : mémoriser la `Grid` au niveau du module et réutiliser la MÊME instance d'un plan à l'autre. Ne jamais reconstruire un maillage à chaque image : une structure qui grandit = un petit maillage par tronçon qui apparaît (méthode de `src/blocs/barrage/chapitres/c4/mondeAccelere.ts`).
- Code et commentaires en français, TypeScript strict, composants React fonctionnels, style du projet.
- Polices installées : `@fontsource/pixelify-sans`, `silkscreen`, `press-start-2p`, `rubik`, `lilita-one`.
- **Ton code doit compiler à tout moment** (`npx tsc --noEmit -p .` avant chaque rendu) : tous les agents partagent le même projet, un fichier cassé bloque les rendus des autres. Si une erreur vient d'un fichier qui n'est pas à toi, attends une minute et réessaie ; ne corrige jamais le fichier d'un autre, signale-le dans ton rapport.

## Vérifier son travail (obligatoire)
- Une image : `npx remotion still src/index.ts <Composition> out/blocs/pyramide/<dossier>/<nom>.png --frame=<n> --gl=angle --log=error`, puis la REGARDER (outil Read) et corriger. `--gl=angle` est obligatoire.
- Une séquence : `npx remotion render src/index.ts <Composition> out/blocs/pyramide/<dossier>/<nom>.mp4 --gl=angle --concurrency=2 --log=error`, puis une planche : `ffmpeg -y -v error -i <mp4> -vf "fps=4,scale=216:-1,tile=6x4" -frames:v 1 <planche>.png`. Plusieurs agents rendent en même temps : `--concurrency=2`, et préférer les images fixes aux longues séquences.
- Range tes images de contrôle dans `out/blocs/pyramide/<ta brique>/`.
- Juger sans complaisance, comme un spectateur exigeant sur téléphone ; au moins deux itérations sur ce que tu vois.
- Rapport final : factuel et précis (chemins exacts, API exacte avec les props, constantes exportées, images de contrôle, limites connues). Il est lu par d'autres agents.

## Pièges connus
- ThreeCanvas + effets : image vide au premier rendu, corrigé par `AdvanceAfterEffects` dans `kit/Stage.tsx` (ne pas l'enlever).
- Mondo en décor : sans lampes locales et avec trop de halo, son bleu vire au violet sous un soleil chaud (voir `src/blocs/marque/banniere/`).
- Le minutage des mots est précis à ±0,1 s : caler les lèvres et les actions sur le début du mot, pas plus fin.
- Points faibles de la vidéo 1 à ne pas refaire : tiers bas de l'image noir ou brun uni, mur sans relief plein cadre, « C » lu « O », plan figurines, texture « moquette ».
