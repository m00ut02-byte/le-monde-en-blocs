# Vidéo 9 « le poisson-globe qui dessine des cercles » (série ANIMAUX) — contrat commun des agents

## Le but
Un short vertical de **64,6 s** (1080×1920, 30 i/s, premier format « plus d'une minute ») pour la chaîne **« Le Monde en Blocs »** (@lemondeenblocs), série **ANIMAUX** (pastille existante `SERIE_ANIMAUX`, `src/blocs/parachute/habillage/index`). Histoire vraie : au large d'Amami-Ōshima (Japon), des cercles parfaits de 2 m apparaissent dans le sable ; pendant 15 ans personne ne sait qui les fait ; en 2011 on surprend l'artiste : un poisson-globe mâle de 12 cm, qui laboure le sable avec ses nageoires plus d'une semaine, décore les crêtes de coquillages, séduit une femelle qui pond au centre (les sillons calment le courant), garde les œufs, puis abandonne son œuvre à la mer et recommence ailleurs. Tout est rendu en code (Remotion + Three.js) en **style blocs**, éclairé comme un film. Ton : enquête qui intrigue, révélation amusée, puis tendresse. Modèles techniques les plus récents : `src/blocs/chicago/`, `src/blocs/mccurdy/`.

Documents à lire avant de travailler :
1. ce contrat ;
2. `src/blocs/poissonglobe/STORYBOARD.md` : le détail de chaque plan. **Il fait foi pour ton plan**, sauf là où ce contrat dit autre chose ;
3. `src/blocs/CATALOGUE.md` : les briques existantes et leurs notices (`src/blocs/notices/`). **On réutilise et on étend, on ne refait pas** (règles n° 2 et 2 bis) ;
4. `src/blocs/notices/kit.md` : le kit 3D (`src/blocs/kit/`), ses conventions et ses pièges (look `SOUS_L_EAU` dans `kit/saisons.ts`) ;
5. `src/blocs/poissonglobe/timing.ts` : le minutage (source unique de vérité).

## Décisions (elles priment sur tout)
- Sujet, texte et storyboard validés par l'utilisateur le 16/10/2026. Personne ne lui pose de question : chacun tranche et note ses choix dans son rapport.
- **Budget de tokens très serré : va droit au but, deux itérations d'images au plus, pas d'exploration ni d'option non demandée, rapport final court.** Mais la qualité de l'image est l'identité de la chaîne : aucun raccourci visible.
- Mondo est **guide à 4 moments** : S04 (surgit, sa lune clignote comme une petite soucoupe, sourcil levé), S07 (bouche bée, se tient la tête devant le cercle géant), S11 (petits cœurs, attendri), S16 (sourit, reste pour la fin de marque). Absent ailleurs. Brique `src/blocs/marque/guide/`, notice `src/blocs/notices/mondo.md`.
- Voix : ElevenLabs, prise faite et découpée (`public/blocs/poissonglobe/voix/L01…L16.wav`, `src/blocs/poissonglobe/voix.json`). **Ne jamais appeler ElevenLabs, ne jamais lire le fichier `.env`.**
- Fin de marque identique à chaque vidéo (module `src/blocs/marque`), posée par l'assemblage après le dernier plan.
- Gratuit et local : aucun téléchargement, aucun service en ligne, aucun paquet à installer.
- Le poisson-globe est un poisson de 12 cm, pas un monstre : mignon, expressif, jamais menaçant ; il ne se gonfle PAS en boule épineuse (ce n'est pas l'histoire) ; il gonfle seulement un peu les joues d'émotion en S11.

## La voix et les plans (un plan par phrase)
| Plan | Chap. | Voix | Image, en une ligne | Mondo |
|---|---|---|---|---|
| S01 | C1 | L01 « Au large du Japon, des plongeurs découvrent un cercle parfait… dessiné dans le sable. » | Fond turquoise, rais de lumière ; deux plongeurs descendent, leurs lampes balaient le sable et révèlent, vu de dessus, le grand cercle à rayons | |
| S02 | C1 | L02 « 2 mètres de large, des rayons réguliers, et un labyrinthe au centre. » | Descente vers le centre du cercle vu de dessus ; ligne « 2 M » ; sur « labyrinthe » le dessin du centre s'éclaire | |
| S03 | C1 | L03 « Puis un autre. Et encore un autre. Pendant 15 ans, personne ne sait qui les fait. » | 2e puis 3e cercle plus loin ; tampons 1995 → 2010 ; un plongeur se gratte le casque | |
| S04 | C2 | L04 « Les courants ? Des plongeurs farceurs ? Ou… des extraterrestres ? » | Trois gags calés sur les mots : flèches de courant ; plongeur au râteau, l'air innocent ; mini-soucoupe en blocs qui file au-dessus du cercle | oui (soucoupe) |
| S05 | C2 | L05 « En 2011, un photographe sous-marin surprend enfin l'artiste. » | Photographe embusqué derrière un rocher ; flash ; image figée en photo, tampon 2011 | |
| S06 | C2 | L06 « Un poisson-globe… de 12 centimètres. » | Gros plan : le poisson-globe tacheté de blanc se retourne vers la caméra, gêné ; règle « 12 CM » | |
| S07 | C2 | L07 « À notre échelle, c'est comme creuser un cercle de 30 mètres… à la nage. » | Un plongeur minuscule au bord d'un cercle immense ; étiquette « 30 M » | oui (bouche bée) |
| S08 | C3 | L08 « Il se colle au fond et laboure le sable avec ses nageoires, sillon après sillon. » | Le poisson à ras du sable, nageoires qui battent, gerbes de grains ; un sillon se creuse derrière lui, encore et encore | |
| S09 | C3 | L09 « Jour et nuit, sans pause, pendant plus d'une semaine. » | Accéléré : lumière jour/nuit qui alterne, le cercle qui se dessine vu de dessus ; compteur « JOUR 1 → 8 » | |
| S10 | C3 | L10 « Puis il décore : des éclats de coquillages, posés sur les crêtes. » | Il pousse du museau un éclat blanc, le pose sur une crête, recule, le replace ; les crêtes se perlent de blanc | |
| S11 | C4 | L11 « Tout ça… pour une femelle. » | La femelle (plus claire, sans taches) arrive ; le mâle se fige, joues un peu gonflées | oui (cœurs) |
| S12 | C4 | L12 « Elle inspecte l'œuvre. Si elle lui plaît, elle pond au centre. » | Elle fait le tour du cercle, l'air critique, s'arrête au centre et pond (petits œufs dorés) ; le mâle fait une pirouette de joie | |
| S13 | C4 | L13 « Et le plus fou : le labyrinthe n'est pas qu'un décor, il calme le courant autour des œufs. » | Coupe légère du sable : particules de courant rapides au-dessus, qui ralentissent dans les sillons ; les œufs au centre immobiles | |
| S14 | C5 | L14 « Le mâle les garde jusqu'à l'éclosion. » | Le mâle tourne autour des œufs, chasse un petit crabe ; les œufs éclosent en minuscules larves | |
| S15 | C5 | L15 « Puis il s'en va, et laisse la mer effacer son chef-d'œuvre. » | Le mâle s'éloigne ; accéléré, le courant adoucit les crêtes, les coquillages roulent, le cercle s'efface vu de dessus | |
| S16 | C5 | L16 « La prochaine fois, il recommencera tout. À zéro. » | Sable lisse ; le petit poisson revient, fixe la caméra et donne le premier coup de nageoire d'un nouveau cercle | oui, reste pour la fin |

Hook à l'écran dès l'image 0 : **« LE MYSTÈRE DES CERCLES SOUS LA MER »** en très gros (y ≈ 300-700), « CERCLES » en mot-clé (L01 dit « cercle » : il s'allume sur le mot).

## Le monde : axes, échelle (les MÊMES cotes pour tous les agents)
- **Échelle de cette vidéo : 1 unité = 10 cm** (monde ×10, pour que le poisson de 12 cm ait des blocs lisibles). Y vers le haut ; +X = est, +Z = sud. Un personnage regarde +Z à yaw 0. Sable au repos à **y = 0**.
- **Poisson-globe** : longueur **1,2** (12 cm), hauteur du corps 0,6, largeur 0,55 ; nage à ras du sable (ventre à y ≈ 0,15) ; pivot au centre du corps.
- **Cercle** (`CercleSable`) centré à l'origine : **diamètre 20** (2 m) ; couronne extérieure de r = 4 à r = 10 en **28 sillons rayonnants** (creux à −0,35, crêtes à +0,35, la crête la plus haute au bord) ; zone centrale r < 4 en petits sillons tortueux (labyrinthe) de 0,1 de profondeur, sable plus fin et plus clair au centre. Props : `progres` 0…1 (le cercle se dessine, sillon par sillon), `deco` 0…1 (éclats de coquillages blancs sur les crêtes), `efface` 0…1 (le courant adoucit tout jusqu'au sable lisse), `echelle` (S07 : cercle géant). Repères exportés : centre, crêtes, place des œufs (centre), point de départ du sillon en cours selon `progres`.
- **Plongeur** : l'humain existant à l'échelle de la vidéo (1,9 m → **19 unités**) : on le pose dans un groupe `scale={10}` ; jamais en plan serré avec le poisson, sauf en S07 (comparaison, où c'est le cercle qui est géant).
- **Œufs** : petites sphères en blocs dorées de 0,08 au centre du cercle ; larves de 0,1.
- Looks : partir de `SOUS_L_EAU` (`kit/saisons.ts`) : turquoise lumineux de jour, bleu nuit pour l'accéléré, doré pour la ponte et l'éclosion. Chaque décor exporte ses looks. Les fonds ne sont jamais un bleu uni plein cadre : rais de lumière, particules en suspension, rochers, algues, sable qui ondule.

## Les risques de cette vidéo
- **Le cercle illisible** : c'est le héros. Vu de dessus il doit se lire en 1 s (rayons nets, ombres dans les sillons, labyrinthe au centre). Lumière rasante ou caustiques, jamais un sable plat sans ombre.
- **Bleu uni** : un fond sous-marin devient vite une soupe bleue. Profondeur par la brume, rais de lumière, particules, silhouettes de rochers et d'algues, sable qui ondule.
- **Poisson petit dans le cadre** : quand il est le sujet, il occupe au moins 25 % de la largeur ; en plan large, le cercle est le sujet.
- **Rythme** : 16 plans en 64 s, certains courts (S11, S14 ≈ 2 s) : un seul sujet clair par plan.

## Qui fait quoi (ne touche qu'à TES fichiers ; n'édite jamais `src/Root.tsx`, `timing.ts`, ni le fichier d'un autre)
| Agent | Fichiers | Exports attendus (noms imposés) | Composition de test |
|---|---|---|---|
| poisson | `src/blocs/persos/PoissonGlobe.tsx` + `src/blocs/persos/poissonglobe/` | `PoissonGlobe` (props `f`, `at`, `yaw`, `variante` `male`/`femelle`, `action`, `regard`, `joues` 0…1, `fatigue` 0…1) aux cotes du contrat ; actions : nager (queue et nageoires vivantes, petit roulis), stationnaire (pectorales qui frétillent, yeux qui bougent), labourer (collé au sable, nageoires qui battent, gerbes de grains, avance par à-coups), pousser un éclat de coquillage du museau, reculer pour juger, se retourner gêné vers la caméra, se figer ému (joues), pirouette de joie, inspecter (femelle, tour lent l'air critique), pondre (femelle), monter la garde (tourner, chasser), s'éloigner, fixer la caméra ; `Oeufs` (prop `eclosion` 0…1 : œufs dorés qui éclosent en larves) ; repères `museau`, `nageoires` | `PoissonGlobeTestPoisson` → `src/blocs/poissonglobe/tests/TestPoisson.tsx` |
| fondmarin | `src/blocs/poissonglobe/decors/FondMarin.tsx`, `decors/CercleSable.tsx`, `decors/CoupeCourant.tsx` + `decors/fond/` | `FondMarin` (sable ondulé à grain, rochers et coraux en blocs, algues qui ondulent, rais de lumière et caustiques qui dansent, particules en suspension, brume bleue en profondeur ; prop `cercles` : liste de cercles à poser avec leurs props ; option `nuit`), `CercleSable` (aux cotes du contrat : `progres`, `deco`, `efface`, `echelle` ; rien reconstruit par image), `CoupeCourant` (S13 : coupe du sable à crêtes, particules de courant rapides au-dessus qui ralentissent dans les sillons ; place des œufs), `LOOK_MER_JOUR`, `LOOK_MER_NUIT`, `LOOK_MER_DORE`, `mixJourNuit(t)`, `REPERES_FOND` (caméras conseillées S01, S02, S03, S07 vue géante, S08, S09 vue de dessus, S15, S16) ; réutiliser le `Crabe` de `src/blocs/tunnel/decors/Ile.tsx` (notice `notices/tunnel-decors.md`) pour S14 | `PoissonGlobeTestFondMarin` → `tests/TestFondMarin.tsx` |
| plongeurs | `src/blocs/persos/` (EXTENSION de l'humain : tenue `plongeur` dans `humain/plongeur.ts` + tenue + textures, méthode de `humain/chicago.ts`) + `src/blocs/poissonglobe/objets/Accessoires.tsx` | Tenue `plongeur` (combinaison sombre à bandes, masque, détendeur, bouteille, palmes ; variante `photographe` avec gros appareil photo à caisson) : nager en palmant (bulles), descendre, éclairer avec une lampe, se gratter la tête (geste générique existant), tenir un râteau l'air innocent, s'embusquer derrière un rocher, photographier (flash), regarder découragé ; objets : `Lampe` (faisceau visible), `AppareilPhoto` (flash 0…1), `Rateau`, `Soucoupe` (mini-soucoupe volante en blocs, hublot lumineux, qui file en laissant des bulles), `Bulles` ; repères de mains | `PoissonGlobeTestPlongeurs` → `tests/TestPlongeurs.tsx` |
| habillage | `src/blocs/poissonglobe/Habillage.tsx` + `src/blocs/poissonglobe/habillage/*` (en réutilisant `chicago/habillage/index`, `mccurdy/habillage/index`, `wombat/habillage/index`, `parachute/habillage/index` SANS les modifier) | `Habillage` (hook « LE MYSTÈRE DES CERCLES SOUS LA MER », « CERCLES » en mot-clé, pastille `SERIE_ANIMAUX`, sous-titres L01 à L16, filigrane), `TEXTES`, `SuiteTampons` réglée (1995 → 2010), `TamponAnnee` (« 2011 »), `LigneMetres` réglée (« 2 M »), `RegleCm` (« 12 CM », modèle : règle « 2 CM » du wombat), `EtiquetteGeante` (« 30 M »), `CompteurJours` réglé (1 → 8), `EtiquettesHypotheses` (« COURANTS ? », « FARCEURS ? », « EXTRATERRESTRES ? »), `CadrePhoto` (cadre de photo blanc qui fige l'image en S05, léger flash), lettrage avec « È », « É », « Œ », « ? » | `PoissonGlobeTestHabillage` → `tests/TestHabillage.tsx` |
| sons | `audio/poissonglobe_sons.py`, `public/blocs/poissonglobe/son/*`, `src/blocs/poissonglobe/sons.json` | catalogue des sons + musique (marimba / kalimba et nappe aquatique : mystère au début, amusé au milieu, tendre à la fin, en sourdine sous la voix) | — |
| chapitre Cn | `src/blocs/poissonglobe/chapitres/Cn.tsx` + `chapitres/cn/*` | `Cn` (f = image GLOBALE), `CUES_Cn` | `PoissonGlobeCn` (seul) et `PoissonGlobeCnHabille` (avec le calque global) |
| mixage | `audio/poissonglobe_mix.py`, `public/blocs/poissonglobe/mix.wav` | — | — |
| assemblage | `src/blocs/poissonglobe/PoissonGlobeLong.tsx`, `timing.ts` (GAP_MIN seulement) | `PoissonGlobeLong` | `PoissonGlobeLong` |
| miniature | `src/blocs/poissonglobe/Miniature.tsx` | `PoissonGlobeMiniature` | `PoissonGlobeMiniature` |

Toutes ces compositions sont déjà déclarées dans `src/Root.tsx` avec des fichiers provisoires : remplace le contenu de TON fichier en gardant le nom exporté. Il y a **5 chapitres** : C1 (S01, S02, S03), C2 (S04, S05, S06, S07), C3 (S08, S09, S10), C4 (S11, S12, S13), C5 (S14, S15, S16). Chaque décor ou objet s'ajoute à `src/blocs/poissonglobe/decors/index.ts` / `objets/index.ts` : ces deux fichiers d'index sont PARTAGÉS, chaque agent n'y AJOUTE que ses propres lignes `export … from`, sans toucher aux autres.

**Chaque agent de brique écrit sa notice** `src/blocs/notices/<brique>.md` (API exacte, exemple, limites ; courte) et ajoute sa ligne à `src/blocs/CATALOGUE.md` (une ligne, sans réécrire le reste du fichier).

**Si tu ÉTENDS une brique existante** (nouveau geste, option, variante, tenue, même dans un fichier à part) : mets aussi à jour la ligne de CETTE brique dans `src/blocs/CATALOGUE.md` (ce qu'elle sait faire désormais, « vidéo 9 ») et ajoute une section « Ajouts de la vidéo 9 » à SA notice (`src/blocs/notices/<brique>.md`, ex. `notices/humain.md`), API exacte. Sinon la vidéo suivante ne voit pas ton ajout et le refait (règle n° 2 bis du catalogue).

## Minutage (`src/blocs/poissonglobe/timing.ts`)
- `VOIX` (phrases placées, avec `mots` minutés et `affiche`), `SHOTS` (S01…S10), `CHAPITRES` (C1…C4), `FIN_MARQUE`, `DURATION`, `motAt(id, i)`, `motDe(id, 'fragment')`, `finMot`, type `Cue`.
- **Aucun numéro d'image en dur** : tout suit SHOTS / VOIX / motAt / motDe. Exemples : motDe('L01', 'cercle'), motDe('L02', 'labyrinthe'), motDe('L04', 'extraterrestres'), motDe('L06', 'centimètres'), motDe('L10', 'coquillages'), motDe('L11', 'femelle'), motDe('L12', 'pond'), motDe('L15', 'effacer'), motDe('L16', 'zéro').
- Seul l'assemblage modifie `timing.ts` (les silences `GAP_MIN`). Un chapitre qui a besoin de plus d'air le demande dans son rapport.

## Vérifier son travail (obligatoire) — et ménager le disque
- **Chaque lancement de Remotion laisse environ 0,5 Go dans le dossier temporaire** : regroupe tes images fixes dans UN lancement avec un script du genre de `out/blocs/tunnel/c1/stills.mjs` (il empaquette une fois, rend plusieurs images, puis supprime son empaquetage) ; recopie-le dans ton dossier `out/blocs/poissonglobe/<toi>/` et adapte-le. Ne supprime rien d'autre dans le dossier temporaire.
- Une séquence : `npx remotion render src/index.ts <Composition> out/blocs/poissonglobe/<dossier>/<nom>.mp4 --gl=angle --concurrency=2 --log=error`, puis une planche : `ffmpeg -y -v error -i <mp4> -vf "fps=4,scale=216:-1,tile=8x5" -frames:v 1 <planche>.png`. `--gl=angle` est obligatoire. Plusieurs agents rendent en même temps.
- REGARDE tes images (outil Read) et corrige ; deux itérations. Laisse une planche de synthèse `out/blocs/poissonglobe/<ta brique ou ton chapitre>/planche.png`.
- Juger sans complaisance, comme un spectateur exigeant sur téléphone.
- Rapport final : court, factuel (chemins, API exacte avec les props, constantes exportées, limites connues). Il est lu par d'autres agents.

## Goûts de l'utilisateur (non négociables)
- **Jamais de personnage figé** : écrasement et étirement de 15 à 20 %, anticipation, rebonds amortis, suivi décalé, regards et clignements fréquents, petits effets (bulles, gerbes de sable, particules en suspension), caméra qui vit. Dans un groupe, chacun est décalé d'un temps.
- Personnages **simples**, grand visage pixel lisible, expressions par textures.
- **La lumière est le levier n° 1** : sources visibles, ombres longues et douces, ombrage des recoins, brume colorée, halo, profondeur de champ en gros plan. Référence : « un film tourné dans un monde en blocs avec un shader pack », jamais « un jeu mobile ».
- Pas de plan « figurines » : en plan moyen le sujet occupe au moins 25 % de la largeur ; pas de masse sombre sans fonction ; pas de personnages qui se chevauchent ou se traversent ; rien d'enterré ; ce qui ne nage pas repose sur le sable.
- Pas de trou de plus de 0,8 s sans voix NI mouvement NI son marquant.

## Organisation de l'écran (calques 2D par-dessus la 3D)
- Pastille de série « ANIMAUX » en haut à gauche (y ≈ 130-200). Hook en haut pendant S01 (y ≈ 300-700). Filigrane de la chaîne : voir la règle de placement dans `src/blocs/marque/Filigrane.tsx` (ne rien poser d'important dans son coin).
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
- Mondo sous l'eau : le look bleu-vert peut le rendre terne ou violet ; lui donner une petite lumière propre.
- Le minutage des mots est précis à ±0,1 s : caler les actions sur le début du mot, pas plus fin.
- Points faibles des vidéos précédentes à ne pas refaire : tiers bas de l'image vide, noir ou uni ; mur sans relief plein cadre ; « C » lu « O » ; plan figurines ; texture « moquette » ; milieu de vidéo trop calme ; sujets petits et haut placés.
- Sous Windows, `import '../habillage'` se résout sur `Habillage.tsx` : importer `'../habillage/index'`.
- Deux faces dans le même plan clignotent : décaler d'un bloc ou de quelques centimètres (sable et cercle, rochers et sable).
- Des décors gardent des éléments même masqués : vérifier le cadre.
- Ne jamais faire `cd` dans un sous-dossier.
