# Vidéo 13 « Et si on bouchait le détroit de Gibraltar ? » (série ET SI… ?) — contrat commun des agents

## Le but
Un short vertical d'environ **64 s** (1080×1920, 30 i/s) pour la chaîne **« Le Monde en Blocs »** (@lemondeenblocs), série **ET SI… ?** (pastille violette `SERIE_ET_SI`, voir `src/blocs/tunnel/habillage/`). Idée : la Méditerranée perd plus d'eau par évaporation que ses fleuves ne lui en apportent ; seul le détroit de Gibraltar (14 km) la remplit depuis l'Atlantique. Bouché, elle baisse d'environ un mètre par an et devient en un millier d'années un gouffre de plusieurs kilomètres tapissé de sel. Retournement : c'est déjà arrivé il y a près de 6 millions d'années (on a retrouvé une couche de sel de plus d'un kilomètre sous le fond). Puis la barrière a cédé : l'Atlantique s'est jeté dans le bassin à mille fois le débit de l'Amazone, la mer remontait de 10 m par jour, pleine en moins de 2 ans. Ton : curieux et joueur, puis grandiose. Tout est rendu en code (Remotion + Three.js) en **style blocs**, éclairé comme un film. Modèles techniques les plus récents : `src/blocs/termites/` (vidéo 12), `src/blocs/tunnel/` (vidéo 6, ET SI… ?), `src/blocs/chaloupe/` (mer et houle).

Documents à lire avant de travailler :
1. ce contrat ;
2. `src/blocs/gibraltar/STORYBOARD.md` : le détail de chaque plan. **Il fait foi pour ton plan**, sauf là où ce contrat dit autre chose (numéros de plans identiques) ;
3. `src/blocs/CATALOGUE.md` : les briques existantes et leurs notices (`src/blocs/notices/`). **On réutilise et on étend, on ne refait pas** (règles n° 2 et 2 bis) ;
4. `src/blocs/notices/kit.md` : le kit 3D (`src/blocs/kit/`), l'eau du kit (`matieres`), ses conventions et ses pièges ;
5. `src/blocs/gibraltar/timing.ts` : le minutage (source unique de vérité).

## Décisions (elles priment sur tout)
- L'utilisateur a validé le storyboard et la voix (17/10/2026). Personne ne lui pose de question : chacun tranche et note ses choix dans son rapport.
- **Budget de tokens très serré : va droit au but, deux itérations d'images au plus, pas d'exploration ni d'option non demandée, rapport final court.** Mais la qualité de l'image est l'identité de la chaîne : aucun raccourci visible.
- Mondo est **guide à 4 moments** : S01 (pose le dernier bloc du mur, s'essuie le front, content), S05 (debout sur le quai de Marseille, regarde l'eau partir loin en bas, se gratte la tête), S10 (sur un rocher au bord de la cascade, s'accroche, ses cheveux-nuages au vent), S13 (retire en douce le dernier bloc du mur, sifflote, reste pour la fin de marque). Absent ailleurs. Brique `src/blocs/marque/guide/`, notice `src/blocs/notices/mondo.md`.
- Voix : ElevenLabs, prise faite et découpée (`public/blocs/gibraltar/voix/L01…L13.wav`, `src/blocs/gibraltar/voix.json`). **Ne jamais appeler ElevenLabs, ne jamais lire le fichier `.env`.**
- Fin de marque identique à chaque vidéo (module `src/blocs/marque`), posée par l'assemblage après le dernier plan.
- Gratuit et local : aucun téléchargement, aucun service en ligne, aucun paquet à installer.
- Géographie lisible mais stylisée : les côtes doivent être reconnaissables (botte de l'Italie, Grèce, Afrique du Nord, Espagne), sans exactitude cartographique. Aucun nom écrit sur les décors : les textes sont dans l'habillage.

## La voix et les plans (un plan par phrase)
| Plan | Chap. | Voix | Image, en une ligne | Mondo |
|---|---|---|---|---|
| S01 | C1 | L01 « Et si on bouchait le détroit de Gibraltar ? Avec un seul mur, on pourrait vider toute la Méditerranée. » | Le détroit vu d'en haut en 3/4 : Espagne au nord, Maroc au sud, rocher de Gibraltar, courant qui file vers l'est ; un mur de gros blocs gris se pose en travers, bloc par bloc | oui (pose le dernier bloc) |
| S02 | C1 | L02 « Ce passage de 14 kilomètres est le seul robinet qui la relie à l'océan. » | Dézoom vers la maquette de toute la Méditerranée : une mer fermée avec un seul goulet à gauche (le mur dedans) ; ligne 14 KM | |
| S03 | C1 | L03 « Car sous le soleil, la Méditerranée s'évapore plus vite que ses fleuves ne la remplissent. » | Maquette sous un soleil blanc, vapeur en petits cubes qui monte partout ; minces filets du Nil et du Rhône | |
| S04 | C2 | L04 « Sans l'Atlantique, elle baisse de près d'un mètre par an. » | Gros plan sur une jetée de port en pierre : l'eau descend le long d'une échelle graduée, coquillages et algues découverts ; compteur −1 M / AN | |
| S05 | C2 | L05 « Les plages reculent, les îles deviennent des montagnes, et Marseille se retrouve au milieu d'un désert. » | Maquette en accéléré : l'eau se retire, Corse, Sardaigne, Sicile, Crète deviennent des massifs ; le port de Marseille perché au bord d'une longue pente sèche | oui (sur le quai) |
| S06 | C2 | L06 « En un millier d'années, il ne reste presque rien : un gouffre de plusieurs kilomètres, tapissé de sel. » | Maquette coupée en long : le bassin presque vide, lacs salés qui brillent tout au fond, croûte blanche de sel, brume de chaleur ; compteur ≈ 1 000 ANS | |
| S07 | C2 | L07 « Et le plus fou… c'est déjà arrivé. Il y a près de 6 millions d'années. » | Même bassin vide, arrêt sur image puis virage vers une teinte ancienne (ciel orangé, pas de villes) ; tampon −6 MILLIONS D'ANNÉES | |
| S08 | C3 | L08 « Les géologues ont retrouvé ce sel : une couche de plus d'un kilomètre, enfouie sous le fond de la mer. » | Aujourd'hui, coupe sous la mer bleue : eau, vase, puis une épaisse couche blanche de sel ; un bateau-foreuse en surface, son train de tiges descend, une carotte blanche remonte ; un géologue la tient | |
| S09 | C3 | L09 « Puis un jour, la barrière de Gibraltar a cédé. » | Époque ancienne : le seuil de roche entre l'océan plein et le bassin vide, un filet d'eau passe, des fissures, la roche s'effondre | |
| S10 | C3 | L10 « L'Atlantique s'est jeté dans le trou : 1 000 fois le débit de l'Amazone. » | Cascade géante : l'océan dévale la pente du détroit en un fleuve d'eau et d'écume en blocs, brume immense, arc-en-ciel ; étiquette × 1 000 AMAZONE | oui (sur un rocher, s'accroche) |
| S11 | C4 | L11 « La mer remontait de 10 mètres par jour. » | Falaise du bassin vide : le niveau monte à vue d'œil, des strates disparaissent l'une après l'autre ; compteur +10 M / JOUR | |
| S12 | C4 | L12 « En moins de 2 ans, la Méditerranée était de nouveau pleine. » | La maquette se remplit en accéléré depuis Gibraltar, le bleu revient partout ; tampon < 2 ANS | |
| S13 | C4 | L13 « Ce petit détroit de 14 kilomètres, c'est tout ce qui empêche la Méditerranée de disparaître. » | Le détroit d'aujourd'hui comme en S01, le courant file tranquillement ; Mondo retire en douce le dernier bloc du mur | oui (reste pour la fin) |

Hook à l'écran dès l'image 0 : **« ET SI ON VIDAIT LA MÉDITERRANÉE ? »** en très gros (y ≈ 300-700), « VIDAIT » en mot-clé (il s'allume sur `motDe('L01', 'vider')`).

## Le monde : TROIS échelles (les MÊMES cotes pour tous les agents)
**A. MAQUETTE de la Méditerranée** (S02, S03, S05, S06, S07, S12) : **1 unité = 10 km** à l'horizontale, **verticale exagérée ×20** (1 unité verticale = 500 m). De Gibraltar (x = 0) au Levant (x ≈ +370), axe Z vers le nord (Afrique du Nord vers z ≈ −40, côte française vers z ≈ +60). Niveau de la mer actuel à **y = 0**. Fond : bassin occidental à ≈ −2,5 km (y ≈ −5), oriental à ≈ −3 à −4 km (y ≈ −7), plaines côtières et plateaux continentaux peu profonds. L'eau est pilotée par `vide` 0…1 (0 = pleine aujourd'hui, 1 = presque vide : quelques lacs salés au plus profond). La maquette est posée sur un socle (on la voit comme une maquette de musée, bords en coupe).
**B. DÉTROIT** (S01, S09, S10, S13) : **1 unité = 10 m**. Le détroit fait 14 km de large (1 400 unités) : on le filme de haut et en 3/4. Rocher de Gibraltar ≈ 420 m (42 unités). Le mur de Mondo est un mur de blocs « jouet » géants (chaque bloc ≈ 300 m, 30 unités) : c'est une image, pas une échelle réelle. Le seuil de roche de S09 et la cascade de S10 : chenal d'environ 4 km de large qui dévale une pente de ≈ 1,5 km vers le bassin vide.
**C. GROS PLANS** (S04, S08, S11) : **1 unité = 1 m** (jetée, géologue, bateau) ; pour la coupe sous la mer de S08, verticale compressée par paliers (eau ≈ 2 000 m, vase, puis sel > 1 km) : c'est un schéma vivant, lisible avant tout.

**Looks** (chaque décor exporte les siens) : **soleil** (S01-S05, S13 : lumière méditerranéenne franche, mer turquoise et bleu profond, ciel bleu), **chaleur** (S06 : blanc écrasant, brume de sel, reflets aveuglants des lacs salés), **ancien** (S07, S09-S12 : ciel orangé poussiéreux, pas de villes, roche brune), **sousMer** (S08 : bleu profond qui s'assombrit vers le bas, couche de sel blanche éclairée).

## Les risques de cette vidéo
- **Une carte plate ne fait pas rêver** : la maquette doit avoir du RELIEF (montagnes des côtes, îles, pentes du bassin) et de la LUMIÈRE (ombres longues, reflets sur l'eau), filmée en 3/4 rasant, jamais en vue de dessus plate.
- **Le vide doit faire peur** : en S05-S06 on doit sentir la profondeur (falaises, pentes, brume au fond, échelle de Marseille ou de Mondo).
- **La cascade est LE plan spectaculaire** : volume d'eau énorme, écume, brume, grondement ; pas un simple plan incliné bleu.
- **Rythme** : 13 plans en 64 s, un seul sujet clair par plan.

## Qui fait quoi (ne touche qu'à TES fichiers ; n'édite jamais `src/Root.tsx`, `timing.ts`, ni le fichier d'un autre)
| Agent | Fichiers | Exports attendus (noms imposés) | Composition de test |
|---|---|---|---|
| maquette | `src/blocs/gibraltar/decors/Maquette.tsx` + `decors/maquette/` | `MaquetteMediterranee` (relief en blocs de tout le bassin et des côtes, socle de musée, props `f`, `vide` 0…1 (l'eau baisse : les plateaux se découvrent d'abord, les îles deviennent des massifs, à la fin quelques lacs salés brillants au plus profond), `sel` 0…1 (croûte blanche qui apparaît sur le fond découvert), `vapeur` 0…1 (petits cubes blancs qui montent), `fleuves` 0…1 (minces filets du Nil et du Rhône), `coupe` 0…1 (la maquette se coupe en long pour montrer la profondeur), `look` 'soleil' / 'chaleur' / 'ancien', `villes` (true : petits repères de villes côtières en blocs, dont le PORT DE MARSEILLE détaillé), `mur` 0…1 (petit mur dans le goulet de Gibraltar)), `REPERES_MAQUETTE` (positions : Gibraltar, Marseille et son quai (pour Mondo), Corse, Sardaigne, Sicile, Crète, Nil, Rhône, point le plus profond ; caméras conseillées S02, S03, S05, S06, S07, S12), `LOOK_MAQUETTE_SOLEIL`, `LOOK_MAQUETTE_CHALEUR`, `LOOK_MAQUETTE_ANCIEN` | `GibraltarTestMaquette` → `tests/TestMaquette.tsx` |
| détroit | `src/blocs/gibraltar/decors/Detroit.tsx` + `decors/detroit/` | `Detroit` (le détroit en relief : côte espagnole et rocher de Gibraltar, côte marocaine et djebel Musa, mer qui se rétrécit, courant qui file vers l'est (`courant` 0…1, écume des vagues), prop `epoque` 'aujourdhui' / 'ancien' (ancien : pas de villes, océan à l'ouest plein, bassin vide à l'est loin en contrebas)), `MurBlocs` (mur de gros blocs gris qui se posent un à un avec rebond et poussière, `blocs` nombre fractionnaire posé, `retire` 0…1 : le dernier bloc s'enlève), `DigueRoche` (seuil de roche entre l'océan et le bassin vide : `fissure` 0…1, `cede` 0…1 : effondrement en blocs, premier filet d'eau), `Cascade` (l'océan dévale la pente : `debit` 0…1, fleuve d'eau en blocs animé, écume, brume immense, arc-en-ciel, éclaboussures), `REPERES_DETROIT` (positions du mur, du dernier bloc (pour Mondo), d'un rocher au bord de la cascade (pour Mondo) ; caméras conseillées S01, S09, S10, S13), `LOOK_DETROIT_SOLEIL`, `LOOK_DETROIT_ANCIEN` | `GibraltarTestDetroit` → `tests/TestDetroit.tsx` |
| gros plans | `src/blocs/gibraltar/decors/GrosPlans.tsx` + `decors/grosplans/` | `JeteePort` (jetée de pierre d'un vieux port méditerranéen, bollards, barque, échelle graduée peinte sur le quai ; `niveau` en m (0 → −8) : l'eau descend, algues et coquillages découverts, flaques ; look 'soleil'), `CoupeFondMarin` (aujourd'hui : surface bleue avec un bateau-foreuse en blocs (derrick, hélipad), eau bleue en dégradé, fond de vase, puis épaisse couche de SEL blanc cristallin, roche dessous ; `forage` 0…1 : le train de tiges descend jusque dans le sel, `carotte` 0…1 : une carotte blanche remonte et sort sur le pont), `FalaiseBassin` (époque ancienne : falaise de strates du bassin vide, l'eau monte à vue d'œil (`niveau` 0…1), strates qui disparaissent, écume au bord), `REPERES_GROSPLANS` (caméras conseillées S04, S08, S11 ; place du géologue sur le pont) ; le géologue = l'humain existant en tenue `chercheurTerrain` (vidéo 12) : s'il faut un geste « tenir une carotte », ÉTENDS l'humain (règle 2 bis) | `GibraltarTestFondMarin` → `tests/TestFondMarin.tsx` |
| habillage | `src/blocs/gibraltar/Habillage.tsx` + `src/blocs/gibraltar/habillage/*` (en réutilisant `tunnel/habillage/index`, `termites/habillage/index`, `chaloupe/habillage/index`, `parachute/habillage/index` SANS les modifier) | `Habillage` (hook « ET SI ON VIDAIT LA MÉDITERRANÉE ? », VIDAIT en mot-clé, pastille `SERIE_ET_SI`, sous-titres L01 à L13, filigrane ; calque global qui pose AUSSI les calques fixes des plans, méthode de `termites/Habillage.tsx`), `TEXTES`, `Ligne14Km` (« 14 KM », positions pilotables), `IconeRobinet` (robinet pixel qui se ferme), `FlechesEvaporation` (grosse flèche « VAPEUR » vers le haut, petites « FLEUVES »), `CompteurMetreAn` (« −1 M / AN »), `CompteurAns` (« ≈ 1 000 ANS »), `TamponMillions` (« −6 MILLIONS D'ANNÉES »), `LigneSel` (« + DE 1 KM »), `EtiquetteAmazone` (« × 1 000 AMAZONE »), `CompteurMetreJour` (« +10 M / JOUR »), `TamponDeuxAns` (« < 2 ANS ») ; props de repositionnement pour les calques qui suivent la caméra (ligne 14 KM, ligne de sel) ; lettrage avec « É », « È », « ≈ », « < », « × », « ' », « ? » | `GibraltarTestHabillage` → `tests/TestHabillage.tsx` |
| sons | `audio/gibraltar_sons.py`, `public/blocs/gibraltar/son/*`, `src/blocs/gibraltar/sons.json` | catalogue des sons (vagues et ressac, courant, mouettes, blocs de pierre qui se posent, vent chaud, vapeur qui siffle doucement, eau qui se retire, craquements de sel, port (cordages, barque), forage (moteur, tiges), roche qui craque et s'effondre, GRONDEMENT de cascade énorme, eau qui monte, whooshs de dézoom et de coupe, tampon, compteur, sifflotement de Mondo) + musique (légère et curieuse au début, suspense qui monte sur le vide, silence avant « c'est déjà arrivé », épique sur la cascade, apaisée à la fin, en sourdine sous la voix) | — |
| chapitre Cn | `src/blocs/gibraltar/chapitres/Cn.tsx` + `chapitres/cn/*` | `Cn` (f = image GLOBALE), `CUES_Cn` | `GibraltarCn` (seul) et `GibraltarCnHabille` (avec le calque global) |
| mixage | `audio/gibraltar_mix.py`, `public/blocs/gibraltar/mix.wav` | — | — |
| assemblage | `src/blocs/gibraltar/GibraltarLong.tsx`, `timing.ts` (GAP_MIN seulement) | `GibraltarLong` | `GibraltarLong` |
| miniature | `src/blocs/gibraltar/Miniature.tsx` | `GibraltarMiniature` | `GibraltarMiniature` |

Toutes ces compositions sont déjà déclarées dans `src/Root.tsx` avec des fichiers provisoires : remplace le contenu de TON fichier en gardant le nom exporté. Il y a **4 chapitres** : C1 (S01, S02, S03), C2 (S04, S05, S06, S07), C3 (S08, S09, S10), C4 (S11, S12, S13). Chaque décor ou objet s'ajoute à `src/blocs/gibraltar/decors/index.ts` / `objets/index.ts` : ces fichiers d'index sont PARTAGÉS, chaque agent n'y **AJOUTE** que ses propres lignes `export … from` à la fin, **sans jamais réécrire le fichier** (sur la vidéo 12, un agent a effacé les exports d'un autre).

**Personne n'attend personne.** Si un import manque encore, utilise une copie locale provisoire et signale-le dans ton rapport.

**Chaque agent de brique écrit sa notice** `src/blocs/notices/<brique>.md` (API exacte, exemple, limites ; courte) et ajoute sa ligne à `src/blocs/CATALOGUE.md` (une ligne, sans réécrire le reste du fichier).

**Si tu ÉTENDS une brique existante** (nouveau geste, option, variante, tenue) : mets aussi à jour la ligne de CETTE brique dans `src/blocs/CATALOGUE.md` (« vidéo 13 ») et ajoute une section « Ajouts de la vidéo 13 » à SA notice, API exacte (règle n° 2 bis du catalogue).

## Minutage (`src/blocs/gibraltar/timing.ts`)
- `VOIX` (phrases placées, avec `mots` minutés et `affiche`), `SHOTS` (S01…S13), `CHAPITRES` (C1…C4), `FIN_MARQUE`, `DURATION`, `motAt(id, i)`, `motDe(id, 'fragment')`, `finMot`, type `Cue`.
- **Aucun numéro d'image en dur** : tout suit SHOTS / VOIX / motAt / motDe. Exemples : motDe('L01', 'mur'), motDe('L01', 'vider'), motDe('L02', '14'), motDe('L02', 'robinet'), motDe('L03', 'évapore'), motDe('L03', 'fleuves'), motDe('L04', 'baisse'), motDe('L05', 'montagnes'), motDe('L05', 'Marseille'), motDe('L06', 'gouffre'), motDe('L06', 'sel'), motDe('L07', 'arrivé'), motDe('L07', 'millions'), motDe('L08', 'couche'), motDe('L08', 'kilomètre'), motDe('L09', 'cédé'), motDe('L10', 'trou'), motDe('L10', 'Amazone'), motDe('L11', 'remontait'), motDe('L12', 'pleine'), motDe('L13', 'disparaître'). Vérifie l'orthographe exacte des mots dans `voix.json` (champ `mots`).
- Seul l'assemblage modifie `timing.ts` (les silences `GAP_MIN`). Un chapitre qui a besoin de plus d'air le demande dans son rapport.

## Vérifier son travail (obligatoire) — et ménager le disque
- **Chaque lancement de Remotion laisse environ 0,5 Go dans le dossier temporaire** : regroupe tes images fixes dans UN lancement avec un script du genre de `out/blocs/termites/persos/stills.mjs` (il empaquette une fois, rend plusieurs images, puis supprime son empaquetage) ; recopie-le dans ton dossier `out/blocs/gibraltar/<toi>/` et adapte-le. Ne supprime rien d'autre dans le dossier temporaire.
- Une séquence : `npx remotion render src/index.ts <Composition> out/blocs/gibraltar/<dossier>/<nom>.mp4 --gl=angle --concurrency=2 --log=error`, puis une planche : `ffmpeg -y -v error -i <mp4> -vf "fps=4,scale=216:-1,tile=8x5" -frames:v 1 <planche>.png`. `--gl=angle` est obligatoire. Plusieurs agents rendent en même temps.
- REGARDE tes images (outil Read) et corrige ; deux itérations. Laisse une planche de synthèse `out/blocs/gibraltar/<ta brique ou ton chapitre>/planche.png`.
- Juger sans complaisance, comme un spectateur exigeant sur téléphone.
- Rapport final : court, factuel (chemins, API exacte avec les props, constantes exportées, limites connues). Il est lu par d'autres agents.

## Goûts de l'utilisateur (non négociables)
- **Jamais de personnage figé** : écrasement et étirement de 15 à 20 %, anticipation, rebonds amortis, suivi décalé, regards et clignements fréquents, petits effets (embruns, poussière, vapeur, gouttes), caméra qui vit.
- **La lumière est le levier n° 1** : soleil, ombres longues et douces, reflets sur l'eau, brume colorée, profondeur. Référence : « un film tourné dans un monde en blocs avec un shader pack », jamais « un jeu mobile ».
- Pas de plan « figurines » : en plan moyen le sujet occupe au moins 25 % de la largeur ; pas de masse sombre sans fonction ; rien d'enterré par erreur ; ce qui ne vole pas repose sur un appui.
- Pas de trou de plus de 0,8 s sans voix NI mouvement NI son marquant.

## Organisation de l'écran (calques 2D par-dessus la 3D)
- Pastille de série « ET SI… ? » en haut à gauche (y ≈ 130-200). Hook en haut pendant S01 (y ≈ 300-700). Filigrane de la chaîne : voir la règle de placement dans `src/blocs/marque/Filigrane.tsx`.
- Sous-titres mot par mot : bande y ≈ 1180-1420. **Ni visage, ni Mondo, ni action principale, ni étiquette dans cette bande** pendant que la voix parle (cadrer le sujet entre y ≈ 500 et 1150).
- Zones sûres : 120 px en haut, 350 px en bas, 140 px à droite.
- Un seul calque d'information par plan (celui du storyboard). Tout texte est vérifié lettre par lettre en taille téléphone.

## Conventions de code (rappel du kit)
- Tout est une fonction pure du numéro d'image : pas de `Math.random`, pas de `Date`, pas d'animation par `useFrame`.
- `VoxelWorld` met les maillages en cache par grille : mémoriser la `Grid` au niveau du module et réutiliser la MÊME instance d'un plan à l'autre. Ne jamais reconstruire un maillage à chaque image : ce qui bouge (eau qui baisse, sel qui apparaît, mur, cascade) se fait par transformations, uniforms de shader, instanciation ou petits maillages (méthode de `src/blocs/termites/decors/paysage/` : hauteurs calculées dans le shader).
- Code et commentaires en français, TypeScript strict, composants React fonctionnels, style du projet.
- Polices installées : `@fontsource/pixelify-sans`, `silkscreen`, `press-start-2p`, `rubik`, `lilita-one`.
- **Ton code doit compiler à tout moment** (`npx tsc --noEmit -p .` avant chaque rendu) : tous les agents partagent le même projet. Si une erreur vient d'un fichier qui n'est pas à toi, attends une minute et réessaie ; ne corrige jamais le fichier d'un autre, signale-le dans ton rapport.

## Pièges connus
- ThreeCanvas + effets : image vide au premier rendu, corrigé par `AdvanceAfterEffects` dans `kit/Stage.tsx` (ne pas l'enlever).
- Le minutage des mots est précis à ±0,1 s : caler les actions sur le début du mot, pas plus fin.
- Points faibles des vidéos précédentes à ne pas refaire : tiers bas de l'image vide ou uni ; ciel vide sur la moitié haute ; vue de dessus plate qui fait « carte » ; plan figurines ; texture « moquette » ; milieu de vidéo trop calme ; décors macro en chaos de cubes ; plongées qui frôlent un relief (bouillie : couper franchement).
- L'eau qui traverse un relief ou clignote contre un fond : décaler de quelques centimètres, masquer l'eau sous le relief.
- Sous Windows, `import '../habillage'` se résout sur `Habillage.tsx` : importer `'../habillage/index'`.
- Grandes scènes : régler `near`/`far` de la caméra et la brume pour éviter le scintillement de profondeur.
- Ne jamais faire `cd` dans un sous-dossier.
