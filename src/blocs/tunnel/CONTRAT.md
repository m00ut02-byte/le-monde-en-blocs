# Vidéo 6 « et si on creusait un trou à travers la Terre ? » — contrat commun des agents

## Le but
Un short vertical d'environ 42 s (1080×1920, 30 i/s) pour la chaîne **« Le Monde en Blocs »** (@lemondeenblocs), première vidéo de la série **ET SI… ?** : « Et si on creusait un trou tout droit à travers la Terre ? » Tout est rendu en code (Remotion + Three.js) en **style blocs** (textures maison), éclairé comme un film. Ton : expérience de pensée joyeuse, « on essaie pour voir ». La vidéo 5 (`src/blocs/pont/`) est le modèle technique le plus récent.

Documents à lire avant de travailler :
1. ce contrat ;
2. `src/blocs/tunnel/STORYBOARD.md` : le détail de chaque plan (L01 = plan S01, etc.). **Il fait foi pour ton plan**, sauf là où ce contrat dit autre chose ;
3. `src/blocs/CATALOGUE.md` : les briques existantes et leurs notices (`src/blocs/notices/`). **On réutilise et on étend, on ne refait pas** ;
4. `src/blocs/castor/CONTRAT.md` et `src/blocs/notices/kit.md` : le kit 3D (`src/blocs/kit/`), ses conventions et ses pièges ;
5. `src/blocs/tunnel/timing.ts` : le minutage (source unique de vérité).

## Décisions de l'utilisateur (elles priment sur tout)
- Sujet, texte et storyboard validés le 13/10/2026. Personne ne lui pose de question : chacun tranche et note ses choix dans son rapport.
- **Budget de tokens très serré** (fin de semaine) : va droit au but, deux itérations d'images au plus, pas d'exploration ni d'option non demandée, rapport final court.
- Mondo est **guide à 4 moments** : L01 (accroche), L05 (« imaginons », il se cache les yeux), L07 (il flotte au centre), L11 (chute, il reste pour la fin de marque). Absent ailleurs. Brique `src/blocs/marque/guide/`, notice `src/blocs/notices/mondo.md`.
- Voix : ElevenLabs, prise faite et découpée (`public/blocs/tunnel/voix/L01…L11.wav`, `src/blocs/tunnel/voix.json`). **Ne jamais appeler ElevenLabs, ne jamais lire le fichier `.env`.**
- Fin de marque identique à chaque vidéo (module `src/blocs/marque`), posée par l'assemblage après le dernier plan.
- Gratuit et local : aucun téléchargement, aucun service en ligne, aucun paquet à installer.
- Vérification des faits légère : pas de source ni de précaution à l'écran ; s'en tenir aux textes du storyboard.

## La voix et les plans (un plan par phrase)
| Plan | Chap. | Voix (texte affiché) | Image, en une ligne | Mondo |
|---|---|---|---|---|
| S01 | C1 | L01 « Et si on creusait un trou tout droit à travers la Terre ? » | Prairie : trou carré tout noir, le voyageur penché au bord, pelleteuse ; puis recul dans l'espace : le globe transpercé d'un trait | oui : inquiet pour son corps de planète |
| S02 | C1 | L02 « Il faudrait creuser près de treize mille kilomètres. » | La Terre en coupe, le tunnel se trace de haut en bas, ligne de mesure « 12 742 KM » | |
| S03 | C1 | L03 « Notre record : 12 kilomètres. À peine une égratignure. » | Zoom sur le haut de la coupe : forage minuscule, « RECORD : 12 KM », tour de forage ; la pelleteuse découragée | |
| S04 | C2 | L04 « Et au centre, il fait aussi chaud qu'à la surface du Soleil. » | Descente jusqu'à la graine qui pulse, petit Soleil à côté, « ≈ 5 500 °C », thermomètre qui éclate | |
| S05 | C2 | L05 « Mais imaginons que le tunnel tienne. Tu sautes ! » | Prairie : le voyageur ajuste ses lunettes, prend son élan, plonge dans le trou sur « sautes » | oui : clin d'œil, puis se cache les yeux |
| S06 | C3 | L06 « Tu accélères jusqu'à vingt-huit mille kilomètres à l'heure ! » | La chute dans le tunnel : strates qui défilent de plus en plus vite, traits de vitesse, compteur « 28 000 KM/H », médaillon de la coupe | |
| S07 | C3 | L07 « Au centre, tu ne pèses plus rien. Mais tu fonces. » | Centre blanc doré : ralenti, il flotte et tourne, « 0 KG » ; sur « Mais tu fonces » il repart d'un coup | oui : flotte, sa lune dérive |
| S08 | C3 | L08 « Puis la Terre te freine, de plus en plus. » | La remontée : strates dans l'ordre inverse, de plus en plus lentes, bras tendus vers la lumière ; compteur qui redescend | |
| S09 | C4 | L09 « Tu arrives de l'autre côté, pile à l'arrêt : il suffit d'attraper le bord. » | Île de nuit étoilée : il sort du trou, s'immobilise au ras du bord, l'attrape d'une main, se hisse, s'assied ; un crabe | |
| S10 | C4 | L10 « Durée du voyage : 42 minutes. » | Gros chronomètre « 42:00 » ; il regarde sa montre ; la coupe avec le trajet complet | |
| S11 | C4 | L11 « Et pour n'importe quel tunnel, même Paris-Tokyo : 42 minutes aussi. » | Le globe : tunnel en biais « PARIS » → « TOKYO », même chronomètre ; puis plusieurs tunnels, tous « 42 » | oui : se tâte, soulagé, clin d'œil, reste pour la fin |

Fil rouge : **la Terre en coupe** avec le point du voyageur qui descend puis remonte (en plein écran en S02, S04, S10 ; en médaillon pendant la chute), et **le trou carré** (prairie de jour au départ, île de nuit à l'arrivée).

Hook à l'écran dès l'image 0 : **« ET SI ON TRAVERSAIT LA TERRE ? »** en très gros (y ≈ 300-700).

## Le monde : axes, échelle (les MÊMES cotes pour tous les agents)
- 1 unité ≈ 1 mètre pour les personnages ; Y vers le haut ; +X = est, +Z = sud. Un personnage regarde +Z à yaw 0. L'humain mesure 1,9.
- **Le trou** : carré de **3 × 3**, centré sur l'origine du décor (x et z de −1,5 à +1,5), bord au niveau du sol y = 0, margelle de blocs de 0,25 de haut autour ; noir profond dedans. Le voyageur se tient au bord sud (z ≈ +2,2) face au nord, la pelleteuse à l'est.
- **Le tunnel (intérieur)** : conduit carré de 3 × 3 le long de Y ; le voyageur tombe au milieu. Les parois défilent (c'est le décor qui bouge, le voyageur reste dans le cadre). Ordre des strates à la descente : terre et racines, roche grise, roche brune, manteau orange, noyau liquide jaune incandescent, graine blanc doré ; ordre inverse à la remontée.
- **La Terre en coupe (maquette)** : sphère de **rayon 10** centrée sur l'origine, à demi ouverte face à +Z (on voit le plan de coupe) ; croûte de 9,5 à 10 (trichée, avec océans bleus et continents verts sur la moitié extérieure), manteau de 5 à 9,5 (rouge-orangé, dégradé), noyau liquide de 2 à 5 (jaune-orangé), graine de 0 à 2 (blanc doré, pulse). Tunnel vertical de largeur 0,5 le long de Y, de (0, 10, 0) à (0, −10, 0). Le point du voyageur : un petit bonhomme orange de 0,8 de haut, position pilotée par `t` de 0 (haut) à 1 (bas).
- **Sens de la chute** : à la descente le voyageur va vers le BAS de l'image ; au centre (S07) il flotte ; pendant la remontée (S08) il va vers le HAUT de l'image, tête en haut ; il ressort du trou de l'île vers le haut.
- Looks : ceux du kit (`kit/saisons.ts`), à fondre avec `mixLook`. Prairie : été ensoleillé, ciel bleu franc. Coupe et globe : look espace, étoiles, la maquette bien éclairée (jamais une boule sombre sur fond noir : halo, lumière d'appoint, étoiles denses). Tunnel : lumière qui vient des parois, de froide (roche) à très chaude (centre). Île : nuit de lune claire et bleutée, LISIBLE, sable clair, palmier, étoiles.

## Les risques de cette vidéo
- **Plans d'espace sombres** (S01 fin, S02, S03, S04, S10, S11) : le sujet doit remplir au moins 70 % de la largeur, fond d'étoiles dense, couleurs chaudes de la coupe. Pas de tiers d'image noir.
- **La chute illisible** (S06 à S08) : le voyageur occupe au moins 30 % de la largeur, bien éclairé, au centre ; les strates sont de grandes bandes de couleurs franches ; la vitesse se lit par le défilement et les traits, pas par un flou.
- **Nuit de l'île** : bleutée et claire, la lune découpe les silhouettes.

## Qui fait quoi (ne touche qu'à TES fichiers ; n'édite jamais `src/Root.tsx`, `timing.ts`, ni le fichier d'un autre)
| Agent | Fichiers | Exports attendus (noms imposés) | Composition de test |
|---|---|---|---|
| terre | `src/blocs/tunnel/objets/*` (importer `…/objets/index`) | `TerreCoupe` (maquette aux cotes ci-dessus ; props : `trace` 0…1 le tunnel se dessine de haut en bas, `t` position du point du voyageur 0…1 ou absent, `pulse` de la graine, `forage` (le petit forage record en haut, avec sa tour), `f`), `CAM_COUPE` (caméras conseillées : entière, zoom haut pour S03, zoom centre pour S04), `MedaillonCoupe` (version 2D ou petite 3D à poser dans un coin de l'écran : coupe simplifiée + point à `t`), `PetitSoleil` (soleil en blocs qui pulse, pour S04), `Thermometre` (monte et éclate, 0…1), `GlobeTunnels` (le globe de `src/blocs/geo/` avec un trait qui le transperce pour S01, puis des tunnels en biais entre deux points pour S11 : `tunnels` = liste de paires de lieux, progression du point 0…1 pour chacun ; repères projetables pour étiqueter « PARIS » et « TOKYO »), `Chronometre` (gros chronomètre en blocs dont l'affichage court jusqu'à « 42:00 » puis claque) | `TunnelTestTerre` → `tunnel/tests/TestTerre.tsx` |
| decors | `src/blocs/tunnel/decors/*` (importer `…/decors/index`) | `Prairie` (jour : herbe, fleurs, quelques arbres, collines, le trou carré 3 × 3 et sa margelle, tas de déblais), `Ile` (nuit : petite île de sable, palmier, mer du kit, étoiles, le même trou carré, un `Crabe` animé), `Tunnel` (intérieur : props `profondeur` 0…1 = position du voyageur dans la traversée (0 = bord de départ, 0,5 = centre, 1 = bord d'arrivée), `defile` = décalage vertical des parois en unités (les chapitres pilotent la vitesse), `f` ; parois en strates aux couleurs du contrat, lumière des parois, traits de vitesse `vitesse` 0…1, disque de lumière du bout du tunnel visible en fin de remontée), `LOOK_PRAIRIE`, `LOOK_ILE`, `LOOK_TUNNEL(profondeur)`, `REPERES_DECORS` (bord du trou, place du voyageur, place de la pelleteuse, caméras conseillées de S01, S05, S06, S07, S08, S09) | `TunnelTestDecors` → `tests/TestDecors.tsx` |
| voyageur | `src/blocs/persos/` (extension de l'humain, sans changer l'existant ; suivre la méthode de `humain/pont.ts`) | tenue `voyageur` (combinaison orange vif, casque blanc à bande, grosses lunettes d'aviateur relevables, gants) ; gestes : se pencher au bord d'un trou et regarder dedans (curieux, un caillou tombe), ajuster ses lunettes, prendre son élan et plonger (bras en avant), chute tête en bas (bras et jambes qui battent, joues et combinaison qui flottent, de la peur à l'euphorie), apesanteur (flotte, tourne lentement, lunettes qui se décollent, sourire béat), remontée tête en haut bras tendus vers le haut (ralentit), s'immobiliser en l'air puis attraper un bord d'une main, se hisser, s'asseoir au bord jambes dans le trou, épousseter son casque, regarder sa montre et hausser les épaules ; repères de mains | `TunnelTestVoyageur` → `tests/TestVoyageur.tsx` |
| habillage | `src/blocs/tunnel/Habillage.tsx` + `tunnel/habillage/*` (en réutilisant `src/blocs/parachute/habillage/index`, `src/blocs/wombat/habillage/index` et `src/blocs/pont/habillage/index` SANS les modifier) | `Habillage` (hook, pastille « ET SI… ? » d'une nouvelle couleur de série, violet, avec une icône « ? », sous-titres, filigrane), `TEXTES`, ligne de mesure « 12 742 KM », étiquette « RECORD : 12 KM », étiquette « ≈ 5 500 °C », `CompteurVitesse` (monte jusqu'à « 28 000 KM/H » puis peut redescendre : valeur pilotée), étiquette « 0 KG », `Chrono2D` facultatif, étiquettes de lieu « PARIS », « TOKYO », pastilles « 42 » pour les tunnels de S11 | `TunnelTestHabillage` → `tests/TestHabillage.tsx` |
| sons | `audio/tunnel_sons.py`, `public/blocs/tunnel/son/*`, `src/blocs/tunnel/sons.json` | catalogue des sons + musique | — |
| chapitre Cn | `src/blocs/tunnel/chapitres/Cn.tsx` + `chapitres/cn/*` | `Cn` (f = image GLOBALE), `CUES_Cn` | `TunnelCn` (seul) et `TunnelCnHabille` (avec le calque global) |
| mixage | `audio/tunnel_mix.py`, `public/blocs/tunnel/mix.wav` | — | — |
| assemblage | `src/blocs/tunnel/TunnelLong.tsx`, `timing.ts` (GAP_MIN seulement) | `TunnelLong` | `TunnelLong` |
| miniature | `src/blocs/tunnel/Miniature.tsx` | `TunnelMiniature` | `TunnelMiniature` |

Toutes ces compositions sont déjà déclarées dans `src/Root.tsx` avec des fichiers provisoires : remplace le contenu de TON fichier en gardant le nom exporté. Il y a **4 chapitres** : C1 (S01, S02, S03), C2 (S04, S05), C3 (S06, S07, S08), C4 (S09, S10, S11).

**Chaque agent de brique écrit sa notice** `src/blocs/notices/<brique>.md` (API exacte, exemple, limites ; courte) et ajoute sa ligne à `src/blocs/CATALOGUE.md` (une ligne, sans réécrire le reste du fichier).

## Minutage (`src/blocs/tunnel/timing.ts`)
- `VOIX` (phrases placées, avec `mots` minutés et `affiche`), `SHOTS` (S01…S11), `CHAPITRES` (C1…C4), `FIN_MARQUE`, `DURATION`, `motAt(id, i)`, `motDe(id, 'fragment')`, `finMot`, type `Cue`.
- **Aucun numéro d'image en dur** : tout suit SHOTS / VOIX / motAt / motDe. Exemples : `motDe('L03', '12')`, `motDe('L05', 'sautes')`, `motDe('L10', '42')`.
- Seul l'assemblage modifie `timing.ts` (les silences `GAP_MIN`). Un chapitre qui a besoin de plus d'air le demande dans son rapport.

## Vérifier son travail (obligatoire) — et ménager le disque
- **Chaque lancement de Remotion laisse environ 0,5 Go dans le dossier temporaire** : regroupe tes images fixes dans UN lancement avec un script du genre de `out/blocs/pont/c4/stills.mjs` (il empaquette une fois, rend plusieurs images, puis supprime son empaquetage) ; recopie-le dans ton dossier `out/blocs/tunnel/<toi>/` et adapte-le. Ne supprime rien d'autre dans le dossier temporaire.
- Une séquence : `npx remotion render src/index.ts <Composition> out/blocs/tunnel/<dossier>/<nom>.mp4 --gl=angle --concurrency=2 --log=error`, puis une planche : `ffmpeg -y -v error -i <mp4> -vf "fps=4,scale=216:-1,tile=8x5" -frames:v 1 <planche>.png`. `--gl=angle` est obligatoire. Plusieurs agents rendent en même temps.
- REGARDE tes images (outil Read) et corrige ; deux itérations. Laisse une planche de synthèse `out/blocs/tunnel/<ta brique ou ton chapitre>/planche.png`.
- Juger sans complaisance, comme un spectateur exigeant sur téléphone.
- Rapport final : court, factuel (chemins, API exacte avec les props, constantes exportées, limites connues). Il est lu par d'autres agents.

## Goûts de l'utilisateur (non négociables)
- **Jamais de personnage figé** : écrasement et étirement de 15 à 20 %, anticipation, rebonds amortis, suivi décalé, regards et clignements fréquents, petits effets (poussière, éclats), caméra qui vit. Dans un groupe, chacun est décalé d'un temps.
- Personnages **simples**, grand visage pixel lisible, expressions par textures.
- **La lumière est le levier n° 1** : soleil bas, ombres longues et douces, ombrage des recoins, brume dorée, halo, profondeur de champ en gros plan. Référence : « un film tourné dans un monde en blocs avec un shader pack », jamais « un jeu mobile ».
- Pas de plan « figurines » : en plan moyen le sujet occupe au moins 25 % de la largeur ; pas de masse sombre sans fonction ; pas de personnages qui se chevauchent ou se traversent ; rien d'enterré ni de flottant.
- Pas de trou de plus de 0,8 s sans voix NI mouvement NI son marquant.

## Organisation de l'écran (calques 2D par-dessus la 3D)
- Pastille de série « ET SI… ? » en haut à gauche (y ≈ 130-200). Hook en haut pendant S01 (y ≈ 300-700). Filigrane de la chaîne : voir la règle de placement dans `src/blocs/marque/Filigrane.tsx` (ne rien poser d'important dans son coin).
- Sous-titres mot par mot : bande y ≈ 1180-1420. **Ni visage, ni Mondo, ni action principale dans cette bande** pendant que la voix parle (cadrer le sujet entre y ≈ 500 et 1150).
- Zones sûres : 120 px en haut, 350 px en bas, 140 px à droite.
- Un seul calque d'information par plan (celui du storyboard). Tout texte est vérifié lettre par lettre en taille téléphone (dans une police pixel, C, O, G, Q, E se confondent vite).

## Conventions de code (rappel du kit)
- Tout est une fonction pure du numéro d'image : pas de `Math.random`, pas de `Date`, pas d'animation par `useFrame`.
- `VoxelWorld` met les maillages en cache par grille : mémoriser la `Grid` au niveau du module et réutiliser la MÊME instance d'un plan à l'autre. Ne jamais reconstruire un maillage à chaque image : une structure qui grandit = un petit maillage par tronçon qui apparaît (méthode de `src/blocs/barrage/chapitres/c4/mondeAccelere.ts` et de `src/blocs/pyramide/decors/Pyramide.tsx`).
- Code et commentaires en français, TypeScript strict, composants React fonctionnels, style du projet.
- Polices installées : `@fontsource/pixelify-sans`, `silkscreen`, `press-start-2p`, `rubik`, `lilita-one`.
- **Ton code doit compiler à tout moment** (`npx tsc --noEmit -p .` avant chaque rendu) : tous les agents partagent le même projet, un fichier cassé bloque les rendus des autres. Si une erreur vient d'un fichier qui n'est pas à toi, attends une minute et réessaie ; ne corrige jamais le fichier d'un autre, signale-le dans ton rapport.

## Pièges connus
- ThreeCanvas + effets : image vide au premier rendu, corrigé par `AdvanceAfterEffects` dans `kit/Stage.tsx` (ne pas l'enlever).
- Mondo en décor : sans lampes locales et avec trop de halo, son bleu vire au violet sous un soleil chaud (voir `src/blocs/marque/banniere/`).
- Le minutage des mots est précis à ±0,1 s : caler les lèvres et les actions sur le début du mot, pas plus fin.
- Points faibles des vidéos précédentes à ne pas refaire : tiers bas de l'image vide, noir ou uni ; mur sans relief plein cadre ; « C » lu « O » ; plan figurines ; texture « moquette » ; milieu de vidéo trop calme ; sujets petits et haut placés.
- Sous Windows, `import '../habillage'` se résout sur `Habillage.tsx` : importer `'../habillage/index'`.
- Deux faces dans le même plan clignotent : décaler d'un bloc ou de quelques centimètres.
- Ne jamais faire `cd` dans un sous-dossier.
