# Vidéo 12 « les termites et leurs 4 000 pyramides » (série ANIMAUX) — contrat commun des agents

## Le but
Un short vertical de **67,8 s** (1080×1920, 30 i/s) pour la chaîne **« Le Monde en Blocs »** (@lemondeenblocs), série **ANIMAUX** (pastille verte `SERIE_ANIMAUX`, voir `src/blocs/parachute/habillage/`). Fait vrai : dans le nord-est du Brésil, sous une forêt sèche et épineuse (la caatinga), environ **200 millions de buttes** de terre de 2,5 m de haut et 9 m de large, régulièrement espacées, couvrent une surface grande comme la Grande-Bretagne. Ce ne sont pas des nids : ce sont les **déblais** d'un immense réseau de tunnels que des termites creusent pour atteindre les feuilles mortes à l'abri. Au total, 10 km³ de terre, soit **4 000 pyramides de Gizeh**, visibles depuis l'espace, certaines vieilles de près de 4 000 ans. La science ne l'a découvert qu'en 2018, quand la forêt a été défrichée pour des pâturages. Et les termites creusent toujours. Ton : émerveillé, rythme de chantier ; les termites sont des ouvriers. Tout est rendu en code (Remotion + Three.js) en **style blocs**, éclairé comme un film. Modèles techniques les plus récents : `src/blocs/chaloupe/`, `src/blocs/hoover/`, `src/blocs/poissonglobe/` (série ANIMAUX).

Documents à lire avant de travailler :
1. ce contrat ;
2. `src/blocs/termites/STORYBOARD.md` : le détail de chaque plan. **Il fait foi pour ton plan**, sauf là où ce contrat dit autre chose (numéros de plans identiques) ;
3. `src/blocs/CATALOGUE.md` : les briques existantes et leurs notices (`src/blocs/notices/`). **On réutilise et on étend, on ne refait pas** (règles n° 2 et 2 bis) ;
4. `src/blocs/notices/kit.md` : le kit 3D (`src/blocs/kit/`), ses conventions et ses pièges ;
5. `src/blocs/termites/timing.ts` : le minutage (source unique de vérité).

## Décisions (elles priment sur tout)
- L'utilisateur a validé le storyboard et la voix (17/10/2026). Personne ne lui pose de question : chacun tranche et note ses choix dans son rapport.
- **Budget de tokens très serré : va droit au but, deux itérations d'images au plus, pas d'exploration ni d'option non demandée, rapport final court.** Mais la qualité de l'image est l'identité de la chaîne : aucun raccourci visible.
- Mondo est **guide à 4 moments** : S02 (se faufile entre les épines, se pique, souffle sur son doigt), S05 (regarde ses pieds, se penche, la caméra plonge avec lui), S08 (compte les pyramides sur ses doigts, abandonne, bouche bée), S13 (s'assoit à côté du termite fier, contemple, reste pour la fin de marque). Absent ailleurs. Brique `src/blocs/marque/guide/`, notice `src/blocs/notices/mondo.md`.
- Voix : ElevenLabs, prise faite et découpée (`public/blocs/termites/voix/L01…L13.wav`, `src/blocs/termites/voix.json`). **Ne jamais appeler ElevenLabs, ne jamais lire le fichier `.env`.**
- Fin de marque identique à chaque vidéo (module `src/blocs/marque`), posée par l'assemblage après le dernier plan.
- Gratuit et local : aucun téléchargement, aucun service en ligne, aucun paquet à installer.
- Rien de répugnant : les termites sont mignons et travailleurs (grosse tête, yeux pixel lisibles), jamais grouillants façon film d'horreur. Pas de reine montrée.
- Pas de marque, de logo ni de texte peint sur les objets ; les textes à l'écran sont dans l'habillage.

## La voix et les plans (un plan par phrase)
| Plan | Chap. | Voix | Image, en une ligne | Mondo |
|---|---|---|---|---|
| S01 | C1 | L01 « Ces milliers de buttes ne sont pas des collines. Ce sont des tas de déblais… laissés par des termites. » | Survol rasant au soleil bas d'une plaine aux buttes rousses à perte de vue ; sur « termites », coupe en macro : un termite pose une boulette au sommet d'une butte | |
| S02 | C1 | L02 « Nord-est du Brésil. Cachées sous une forêt sèche et épineuse, il y en a environ 200 millions. » | Globe en blocs qui tourne vers le Nord-Est du Brésil, zoom ; plongée dans la caatinga (arbustes gris épineux, cactus) où les buttes émergent entre les branches ; compteur 200 000 000 | oui (épines) |
| S03 | C1 | L03 « Chacune : 2,5 mètres de haut, 9 mètres de large. » | Le chercheur au pied d'une butte qui le domine, il déroule son mètre ; lignes de mesure 2,5 M (verticale) puis 9 M (horizontale) | |
| S04 | C1 | L04 « Et pourtant, aucune n'est un nid. Pas de chambre, pas de reine. Juste de la terre. » | La butte s'ouvre en écorché : terre pleine et tassée, aucune salle ; étiquettes barrées NID, REINE | |
| S05 | C2 | L05 « Alors d'où vient toute cette terre ? D'en dessous. » | Sur « D'en dessous », la caméra plonge à travers le sol au pied de la butte | oui (regarde ses pieds, plonge) |
| S06 | C2 | L06 « Sous la forêt, les termites creusent un immense réseau de tunnels, pour aller chercher les feuilles mortes à l'abri. » | Bloc-diagramme du sous-sol en strates : un réseau de galeries se ramifie et relie plusieurs buttes ; puis macro : un termite sort d'un trou dans la litière et tire une feuille morte dans la galerie | |
| S07 | C2 | L07 « Chaque grain de terre creusé doit bien aller quelque part. Alors ils le remontent… et l'empilent. Grain par grain. » | Macro : file de termites dans une galerie montante, chacun une boulette dans les mandibules ; au sommet, dépôt ; puis la butte grandit en accéléré (échelle paysage) | |
| S08 | C3 | L08 « Additionnez tous ces tas : 10 km³ de terre. L'équivalent de 4 000 pyramides de Gizeh. » | La terre des buttes s'envole en flux de blocs et se range en pyramides de Gizeh qui se multiplient en rangées jusqu'à l'horizon ; compteur 4 000 PYRAMIDES | oui (compte sur ses doigts) |
| S09 | C3 | L09 « Le tout, sur une surface grande comme la Grande-Bretagne. Visible depuis l'espace. » | Dézoom continu de la plaine jusqu'à l'orbite : les buttes deviennent un grain de points ; silhouette de la Grande-Bretagne posée par-dessus à la même échelle | |
| S10 | C3 | L10 « Et ce chantier ne date pas d'hier : les plus vieilles buttes ont près de 4 000 ans. » | Une butte en coupe avec ses couches de terre datées ; les ombres tournent en accéléré (jours, saisons) ; tampon ≈ 4 000 ANS | |
| S11 | C4 | L11 « Pourtant, la science ne l'a découvert qu'en 2018… quand la forêt a été défrichée pour faire des pâturages. » | Les arbustes disparaissent par bandes et révèlent les buttes alignées ; le chercheur arrive, regarde, note dans son carnet ; tampon 2018 | |
| S12 | C4 | L12 « Et le chantier n'est pas fini : sous nos pieds, les termites creusent toujours. » | Bloc-diagramme au crépuscule : surface calme, dessous les galeries s'allongent encore ; une boulette arrive au sommet d'une butte | |
| S13 | C4 | L13 « Le plus grand ouvrage jamais bâti par un insecte… est un tas de gravats. » | Plan rasant sur l'océan de buttes au coucher du soleil ; macro : le termite fier au sommet de la butte du premier plan | oui (s'assoit à côté, reste pour la fin) |

Hook à l'écran dès l'image 0 : **« 4 000 PYRAMIDES… FAITES PAR DES TERMITES »** en très gros (y ≈ 300-700), « TERMITES » en mot-clé (il s'allume sur `motDe('L01', 'termites')`).

## Le monde : DEUX échelles (les MÊMES cotes pour tous les agents)
**A. Échelle PAYSAGE : 1 unité = 1 m.** Y vers le haut, sol moyen à **y = 0**.
- **Butte** : dôme conique arrondi de terre rousse tassée (pas une pyramide à gradins grossière : profil doux en blocs de 0,25 m), **2,5 m** de haut, **9 m** de diamètre, quelques touffes d'herbe sèche et cailloux au pied. Buttes **régulièrement espacées d'environ 20 m** (grille hexagonale avec un léger désordre déterministe), jusqu'à l'horizon (instanciées, LOD : blocs proches, simple cône au loin).
- **Caatinga** : arbustes gris-argent épineux de 2 à 4 m, branches tortueuses presque sans feuilles, quelques cactus colonnes de 3 à 5 m, sol de terre rousse et herbe sèche paille. Elle cache les buttes (on ne les voit bien qu'en plongée ou défrichée).
- **Chercheur** : la brique humaine à l'échelle 1 (1,8-1,9 m, grosse tête) : il fait les 3/4 de la hauteur d'une butte.
- **Sous-sol** (bloc-diagramme, S05-S06, S12) : tranche de terrain de ≈ 60 m × 25 m vue en coupe, 6 m de profondeur ; galeries de **0,3 à 0,5 m** de diamètre (exagérées pour être lisibles : c'est un schéma vivant), réseau qui relie 3 buttes.
- **Pyramide de Gizeh** (S08) : la vraie fait 146 m ; on garde les PROPORTIONS (base 230 m) mais l'agent « échelle » choisit l'échelle de la scène pour que le plan se lise (rangées jusqu'à l'horizon).

**B. Échelle MACRO : 1 unité = 1 cm.** Pour tout ce qui montre un termite (S01 fin, S06 fin, S07, S12 fin, S13 fin).
- **Termite ouvrier** (Syntermes) : corps de **1,2 cm** de long (tête ≈ 0,35 cm, grosse et ronde), à l'échelle macro donc **1,2 unité**. Boulette de terre portée : ≈ 0,15 cm.
- **Grains de terre** : blocs de 0,1 à 0,2 cm ; galerie macro : 0,6 à 0,8 cm de diamètre ; feuille morte : 3 à 5 cm.
- Les décors macro (`MacroSol`) sont faits pour être filmés avec une **profondeur de champ courte** (flou d'arrière-plan fort) : c'est ce qui vend l'échelle.

**Looks** (chaque décor exporte les siens) : **dore** (S01-S03, S13 : soleil bas chaud, ombres longues, poussière en suspension dorée), **jour** (S04, S08-S11 : lumière franche, ciel bleu pâle, brume de chaleur au loin), **sous-sol** (S05-S07 : ocre et terre fraîche, lumière douce de « maquette » sur la coupe, surface ensoleillée au-dessus), **crepuscule** (S12 : bleu-violet en surface, coupe éclairée chaud).

## Les risques de cette vidéo
- **L'échelle illisible** : une butte seule ressemble à un tas quelconque. Toujours un repère d'échelle (chercheur, arbuste, termite, Mondo) et l'effet « à perte de vue » (rangées régulières jusqu'à l'horizon, brume de chaleur).
- **La couleur monotone** : terre rousse partout = plan orange plat. Contraste avec le ciel bleu, le gris-argent de la caatinga, les ombres violettes, les strates variées (ocre, rouille, brun, beige) du sous-sol.
- **Le macro qui fait « jouet »** : en macro, grains de terre en relief, poussière, profondeur de champ, lumière rasante.
- **Rythme** : 13 plans en 68 s, un seul sujet clair par plan ; le milieu (S08-S09) doit être spectaculaire.

## Qui fait quoi (ne touche qu'à TES fichiers ; n'édite jamais `src/Root.tsx`, `timing.ts`, ni le fichier d'un autre)
| Agent | Fichiers | Exports attendus (noms imposés) | Composition de test |
|---|---|---|---|
| persos | `src/blocs/termites/persos/Termite.tsx` + `persos/termite/` + `persos/index.ts` ; EXTENSION de l'humain dans `src/blocs/persos/humain/termites.ts` (+ fichiers associés, méthode de `humain/chaloupe.ts`) | `Termite` (ouvrier en blocs à l'échelle macro : corps segmenté brun-roux, grosse tête ronde orangée à yeux pixel expressifs, mandibules, antennes qui vivent, 6 pattes articulées ; props `f`, `action`, position/orientation, `porte` (boulette dans les mandibules) ; actions : `marche` (cycle de pattes, rebond), `creuse` (mandibules, grains qui volent), `porte` (boulette, marche chargée), `depose` (pose et tasse la boulette, petit nuage), `tireFeuille` (recule en tirant une feuille plus grande que lui), `fier` (se dresse, antennes hautes, torse bombé), `regardeCamera` ; jamais figé), `FileTermites` (props `chemin` (points 3D), `nombre`, `f`, `vitesse`, `porte` : file qui suit un chemin, chacun décalé d'un temps, meshes partagés), `Boulette` ; tenue humaine `chercheurTerrain` (chapeau de brousse, chemise kaki, gilet à poches, carnet, mètre ruban jaune) et gestes `mesure` (déroule le mètre vers le haut puis à l'horizontale, repère de main exporté), `noteCarnet`, `ebahi` (recule d'un pas, chapeau qu'il retient) | `TermitesTestPersos` → `tests/TestPersos.tsx` |
| paysage | `src/blocs/termites/decors/Paysage.tsx` + `decors/paysage/` | `Plaine` (sol de terre rousse et herbe sèche jusqu'à l'horizon, buttes instanciées en grille hexagonale ≈ 20 m, caatinga `densite` 0…1, `defriche` 0…1 (les arbustes disparaissent par BANDES parallèles qui avancent, souches et terre nue), brume de chaleur, prop `look` 'dore' / 'jour' / 'crepuscule' / 'coucher', option `ombresAccelerees` (soleil qui tourne : jours en accéléré)), `Butte` (une butte détaillée au premier plan : `croissance` 0…1 (elle monte de 0 à 2,5 m, grains qui roulent), `ecorche` 0…1 (s'ouvre en coupe : terre pleine tassée, AUCUNE salle), `couches` 0…1 (strates datées colorées visibles dans la coupe)), `Caatinga` (bosquet d'arbustes épineux et de cactus pour les premiers plans, `vent` 0…1), `REPERES_PAYSAGE` (positions des buttes proches, caméras conseillées S01, S02 fin, S03, S04, S10, S11, S13), `LOOK_DORE`, `LOOK_JOUR`, `LOOK_CREPUSCULE`, `LOOK_COUCHER` | `TermitesTestPaysage` → `tests/TestPaysage.tsx` |
| sous-sol | `src/blocs/termites/decors/SousSol.tsx` + `decors/soussol/` | `CoupeSol` (bloc-diagramme à l'échelle paysage : tranche de terrain en strates (terre rousse, argile, sable, cailloux), 3 buttes en surface et une caatinga clairsemée, réseau de galeries qui se RAMIFIE et relie les buttes (`reseau` 0…1 : les galeries poussent comme des racines), petites boulettes lumineuses qui circulent dans les galeries (`flux` 0…1), feuilles mortes en surface, prop `look` 'sousSol' / 'crepuscule'), `PlongeeSol` (transition S05 : la caméra traverse la surface puis la terre jusqu'au réseau, `t` 0…1, couches qui défilent), `MacroSol` (échelle MACRO 1 u = 1 cm : prop `vue` 'litiere' (sol de feuilles mortes et grains avec un trou de galerie), 'galerie' (galerie montante en coupe, parois grumeleuses, lumière qui vient d'en haut), 'sommet' (sommet de butte à ciel ouvert, grains frais déposés, plaine floue derrière) ; `look` 'dore' / 'sousSol' / 'coucher'), `FeuilleMorte` (feuille sèche de 4 cm en blocs, plis, nervures, se laisse tirer), `CHEMINS_MACRO` (chemins de file pour `FileTermites` dans la galerie et au sommet), `REPERES_SOUSSOL` (caméras conseillées S05, S06, S07, S12) | `TermitesTestSousSol` → `tests/TestSousSol.tsx` |
| échelle | `src/blocs/termites/decors/Echelle.tsx` + `decors/echelle/` | `ChampPyramides` (pyramides de Gizeh simplifiées et instanciées, en rangées jusqu'à l'horizon, `nombre` 0…4000 qui apparaissent par vagues de l'avant vers le fond avec un petit rebond de pose ; les premières détaillées : réutiliser la brique `Pyramide` de `src/blocs/pyramide/decors/` si elle tient la cadence, sinon un modèle propre), `FluxTerre` (la terre des buttes s'élève en rubans de petits blocs roux qui volent et convergent vers une pyramide, `t` 0…1), `VueOrbite` (dézoom continu piloté par `altitude` (en m, de 50 à 2 000 000) : la plaine aux buttes devient une texture de points réguliers, puis une tache sur le Nord-Est du Brésil sur le globe en blocs (réutiliser `src/blocs/geo/` en l'étendant si besoin, règle 2 bis) ; `contour` 0…1 : silhouette de la Grande-Bretagne en blocs blancs posée à la même échelle sur la zone ; sert aussi en sens inverse pour S02 (du globe vers la caatinga)), `REPERES_ECHELLE` (caméras conseillées S02 début, S08, S09) | `TermitesTestEchelle` → `tests/TestEchelle.tsx` |
| habillage | `src/blocs/termites/Habillage.tsx` + `src/blocs/termites/habillage/*` (en réutilisant `parachute/habillage/index`, `chaloupe/habillage/index`, `hoover/habillage/index`, `chicago/habillage/index`, `pont/…`, `tunnel/…` SANS les modifier) | `Habillage` (hook « 4 000 PYRAMIDES… FAITES PAR DES TERMITES », TERMITES en mot-clé, pastille `SERIE_ANIMAUX`, sous-titres L01 à L13, filigrane ; calque global qui pose AUSSI les calques fixes des plans, méthode de `chaloupe/Habillage.tsx`), `TEXTES`, `Compteur200M` (« 200 000 000 » qui défile, icône de butte pixel), `LignesButte` (« 2,5 M » verticale puis « 9 M » horizontale, positions pilotées), `EtiquettesBarrees` (« NID », « REINE » qui se barrent d'un trait rouge), `Compteur4000` (« 4 000 PYRAMIDES » avec icône de pyramide, précédé de « 10 KM³ »), `EtiquetteGB` (« GRANDE-BRETAGNE » à pointe), `TamponAns` (« ≈ 4 000 ANS »), `TamponAnnee` réglé (« 2018 ») ; lettrage avec « ≈ », « ³ », « … », « É » | `TermitesTestHabillage` → `tests/TestHabillage.tsx` |
| sons | `audio/termites_sons.py`, `public/blocs/termites/son/*`, `src/blocs/termites/sons.json` | catalogue des sons (vent chaud, insectes et oiseaux de la caatinga, branches sèches, grattements de mandibules, petits pas, grains qui roulent, boulette qui se pose, feuille sèche traînée, terre qui s'éboule, plongée dans le sol, whoosh de dézoom, souffle d'altitude, pyramides qui se posent, tampon, trait qui barre) + musique (percussions boisées et marimba « chantier » ludique, montée d'émerveillement sur S08-S09, retour intime sur S12, note chaude finale, en sourdine sous la voix) | — |
| chapitre Cn | `src/blocs/termites/chapitres/Cn.tsx` + `chapitres/cn/*` | `Cn` (f = image GLOBALE), `CUES_Cn` | `TermitesCn` (seul) et `TermitesCnHabille` (avec le calque global) |
| mixage | `audio/termites_mix.py`, `public/blocs/termites/mix.wav` | — | — |
| assemblage | `src/blocs/termites/TermitesLong.tsx`, `timing.ts` (GAP_MIN seulement) | `TermitesLong` | `TermitesLong` |
| miniature | `src/blocs/termites/Miniature.tsx` | `TermitesMiniature` | `TermitesMiniature` |

Toutes ces compositions sont déjà déclarées dans `src/Root.tsx` avec des fichiers provisoires : remplace le contenu de TON fichier en gardant le nom exporté. Il y a **4 chapitres** : C1 (S01, S02, S03, S04), C2 (S05, S06, S07), C3 (S08, S09, S10), C4 (S11, S12, S13). Chaque décor ou objet s'ajoute à `src/blocs/termites/decors/index.ts` / `objets/index.ts` / `persos/index.ts` : ces fichiers d'index sont PARTAGÉS, chaque agent n'y AJOUTE que ses propres lignes `export … from`, sans toucher aux autres.

**Dépendances entre briques** (elles travaillent en même temps) : personne n'attend personne. L'agent « sous-sol » teste ses vues macro avec un termite provisoire (simple capsule) puis, dès que `Termite` existe dans `persos/index.ts`, vérifie une image avec le vrai. L'agent « paysage » teste la butte avec l'humain chercheur existant. Si un import manque encore, utilise une copie locale provisoire et signale-le dans ton rapport.

**Chaque agent de brique écrit sa notice** `src/blocs/notices/<brique>.md` (API exacte, exemple, limites ; courte) et ajoute sa ligne à `src/blocs/CATALOGUE.md` (une ligne, sans réécrire le reste du fichier).

**Si tu ÉTENDS une brique existante** (nouveau geste, option, variante, tenue, globe, même dans un fichier à part) : mets aussi à jour la ligne de CETTE brique dans `src/blocs/CATALOGUE.md` (ce qu'elle sait faire désormais, « vidéo 12 ») et ajoute une section « Ajouts de la vidéo 12 » à SA notice (`src/blocs/notices/<brique>.md`), API exacte (règle n° 2 bis du catalogue).

## Minutage (`src/blocs/termites/timing.ts`)
- `VOIX` (phrases placées, avec `mots` minutés et `affiche`), `SHOTS` (S01…S13), `CHAPITRES` (C1…C4), `FIN_MARQUE`, `DURATION`, `motAt(id, i)`, `motDe(id, 'fragment')`, `finMot`, type `Cue`.
- **Aucun numéro d'image en dur** : tout suit SHOTS / VOIX / motAt / motDe. Exemples : motDe('L01', 'termites'), motDe('L02', 'épineuse'), motDe('L02', 'millions'), motDe('L03', 'haut'), motDe('L03', 'large'), motDe('L04', 'nid'), motDe('L04', 'reine'), motDe('L05', 'dessous'), motDe('L06', 'tunnels'), motDe('L06', 'feuilles'), motDe('L07', 'remontent'), motDe('L07', 'empilent'), motDe('L08', 'km'), motDe('L08', 'pyramides'), motDe('L09', 'Grande-Bretagne'), motDe('L09', 'espace'), motDe('L10', 'ans'), motDe('L11', '2018'), motDe('L11', 'défrichée'), motDe('L12', 'creusent'), motDe('L13', 'gravats'). Vérifie l'orthographe exacte des mots dans `voix.json` (champ `mots`).
- Seul l'assemblage modifie `timing.ts` (les silences `GAP_MIN`). Un chapitre qui a besoin de plus d'air le demande dans son rapport.

## Vérifier son travail (obligatoire) — et ménager le disque
- **Chaque lancement de Remotion laisse environ 0,5 Go dans le dossier temporaire** : regroupe tes images fixes dans UN lancement avec un script du genre de `out/blocs/tunnel/c1/stills.mjs` (il empaquette une fois, rend plusieurs images, puis supprime son empaquetage) ; recopie-le dans ton dossier `out/blocs/termites/<toi>/` et adapte-le. Ne supprime rien d'autre dans le dossier temporaire.
- Une séquence : `npx remotion render src/index.ts <Composition> out/blocs/termites/<dossier>/<nom>.mp4 --gl=angle --concurrency=2 --log=error`, puis une planche : `ffmpeg -y -v error -i <mp4> -vf "fps=4,scale=216:-1,tile=8x5" -frames:v 1 <planche>.png`. `--gl=angle` est obligatoire. Plusieurs agents rendent en même temps.
- REGARDE tes images (outil Read) et corrige ; deux itérations. Laisse une planche de synthèse `out/blocs/termites/<ta brique ou ton chapitre>/planche.png`.
- Juger sans complaisance, comme un spectateur exigeant sur téléphone.
- Rapport final : court, factuel (chemins, API exacte avec les props, constantes exportées, limites connues). Il est lu par d'autres agents.

## Goûts de l'utilisateur (non négociables)
- **Jamais de personnage figé** : écrasement et étirement de 15 à 20 %, anticipation, rebonds amortis, suivi décalé, regards et clignements fréquents, petits effets (poussière, grains qui roulent, brume de chaleur, feuilles qui frémissent), caméra qui vit. Dans un groupe, chacun est décalé d'un temps.
- Personnages **simples**, grand visage pixel lisible, expressions par textures (effort, fierté, surprise, émerveillement).
- **La lumière est le levier n° 1** : soleil bas, ombres longues et douces, ombrage des recoins, poussière dorée, brume colorée, profondeur de champ en macro. Référence : « un film tourné dans un monde en blocs avec un shader pack », jamais « un jeu mobile ».
- Pas de plan « figurines » : en plan moyen le sujet occupe au moins 25 % de la largeur ; pas de masse sombre sans fonction ; pas d'objets qui se chevauchent ou se traversent ; rien d'enterré par erreur ; ce qui ne vole pas repose sur un appui.
- Pas de trou de plus de 0,8 s sans voix NI mouvement NI son marquant.

## Organisation de l'écran (calques 2D par-dessus la 3D)
- Pastille de série « ANIMAUX » en haut à gauche (y ≈ 130-200). Hook en haut pendant S01 (y ≈ 300-700). Filigrane de la chaîne : voir la règle de placement dans `src/blocs/marque/Filigrane.tsx`.
- Sous-titres mot par mot : bande y ≈ 1180-1420. **Ni visage, ni Mondo, ni action principale dans cette bande** pendant que la voix parle (cadrer le sujet entre y ≈ 500 et 1150).
- Zones sûres : 120 px en haut, 350 px en bas, 140 px à droite.
- Un seul calque d'information par plan (celui du storyboard). Tout texte est vérifié lettre par lettre en taille téléphone.

## Conventions de code (rappel du kit)
- Tout est une fonction pure du numéro d'image : pas de `Math.random`, pas de `Date`, pas d'animation par `useFrame`.
- `VoxelWorld` met les maillages en cache par grille : mémoriser la `Grid` au niveau du module et réutiliser la MÊME instance d'un plan à l'autre. Ne jamais reconstruire un maillage à chaque image : ce qui bouge (butte qui monte, galeries qui poussent, arbustes qui disparaissent, pyramides qui apparaissent) se fait par transformations, uniforms de shader, instanciation ou petits maillages (méthode de `src/blocs/pyramide/decors/Pyramide.tsx` et de `src/blocs/poissonglobe/decors/fond/sable.ts`). Les milliers de buttes et de pyramides : `InstancedMesh` obligatoire.
- Code et commentaires en français, TypeScript strict, composants React fonctionnels, style du projet.
- Polices installées : `@fontsource/pixelify-sans`, `silkscreen`, `press-start-2p`, `rubik`, `lilita-one`.
- **Ton code doit compiler à tout moment** (`npx tsc --noEmit -p .` avant chaque rendu) : tous les agents partagent le même projet. Si une erreur vient d'un fichier qui n'est pas à toi, attends une minute et réessaie ; ne corrige jamais le fichier d'un autre, signale-le dans ton rapport.

## Pièges connus
- ThreeCanvas + effets : image vide au premier rendu, corrigé par `AdvanceAfterEffects` dans `kit/Stage.tsx` (ne pas l'enlever).
- Le minutage des mots est précis à ±0,1 s : caler les actions sur le début du mot, pas plus fin.
- Points faibles des vidéos précédentes à ne pas refaire : tiers bas de l'image vide, noir ou uni ; mur sans relief plein cadre ; « C » lu « O » ; plan figurines ; texture « moquette » ; milieu de vidéo trop calme ; sujets petits et haut placés ; plongées de caméra qui frôlent un relief (bouillie brune : couper franchement).
- Sous Windows, `import '../habillage'` se résout sur `Habillage.tsx` : importer `'../habillage/index'`.
- Deux faces dans le même plan clignotent : décaler d'un bloc ou de quelques centimètres.
- Grandes scènes (horizon, orbite) : régler `near`/`far` de la caméra (ou plusieurs caméras/échelles) et la brume pour éviter le scintillement de profondeur.
- Ne jamais faire `cd` dans un sous-dossier.
