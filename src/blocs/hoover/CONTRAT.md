# Vidéo 10 « le barrage qui aurait mis 125 ans à refroidir » (série CHANTIERS) — contrat commun des agents

## Le but
Un short vertical de **67,9 s** (1080×1920, 30 i/s) pour la chaîne **« Le Monde en Blocs »** (@lemondeenblocs), série **CHANTIERS** (pastille `SERIE_CHANTIERS`, voir `src/blocs/chicago/Habillage.tsx`). Histoire vraie : le barrage Hoover (1931-1935). Il faut d'abord détourner le fleuve Colorado par 4 tunnels et purger les falaises (ouvriers acrobates à la dynamite). Puis le problème : le béton chauffe en durcissant ; coulé d'un seul bloc, le mur aurait mis 125 ans à refroidir en se fissurant. La solution : le construire **en blocs** (plus de 200 colonnes, couches de 1,50 m), avec dans chaque couche des tuyaux d'eau glacée (une usine fait 1 000 t de glace par jour, 900 km de tuyaux), tuyaux remplis de béton à la fin. Fini en 1935 avec 2 ans d'avance ; la légende des ouvriers coulés dans le béton est impossible (une couche = 1,50 m) ; 90 ans plus tard, le béton durcit encore. Tout est rendu en code (Remotion + Three.js) en **style blocs**, éclairé comme un film. Modèles techniques les plus récents : `src/blocs/poissonglobe/`, `src/blocs/chicago/`.

Documents à lire avant de travailler :
1. ce contrat ;
2. `src/blocs/hoover/STORYBOARD.md` : le détail de chaque plan. **Il fait foi pour ton plan**, sauf là où ce contrat dit autre chose ;
3. `src/blocs/CATALOGUE.md` : les briques existantes et leurs notices (`src/blocs/notices/`). **On réutilise et on étend, on ne refait pas** (règles n° 2 et 2 bis) ;
4. `src/blocs/notices/kit.md` : le kit 3D (`src/blocs/kit/`), ses conventions et ses pièges (looks désert, `journeeDesert`, `brumeDesert` dans `kit/saisons.ts`) ;
5. `src/blocs/hoover/timing.ts` : le minutage (source unique de vérité).

## Décisions (elles priment sur tout)
- Production confiée en autonomie complète par l'utilisateur (16/10/2026). Personne ne lui pose de question : chacun tranche et note ses choix dans son rapport.
- **Budget de tokens très serré : va droit au but, deux itérations d'images au plus, pas d'exploration ni d'option non demandée, rapport final court.** Mais la qualité de l'image est l'identité de la chaîne : aucun raccourci visible.
- Mondo est **guide à 4 moments** : S05 (surgit, grimace « oh oh »), S08 (clin d'œil complice : lui aussi est en blocs), S11 (grelotte, petit glaçon sur la lune), S16 (sourit, reste pour la fin de marque). Absent ailleurs. Brique `src/blocs/marque/guide/`, notice `src/blocs/notices/mondo.md`.
- Voix : ElevenLabs, prise faite et découpée (`public/blocs/hoover/voix/L01…L16.wav`, `src/blocs/hoover/voix.json`). **Ne jamais appeler ElevenLabs, ne jamais lire le fichier `.env`.**
- Fin de marque identique à chaque vidéo (module `src/blocs/marque`), posée par l'assemblage après le dernier plan.
- Gratuit et local : aucun téléchargement, aucun service en ligne, aucun paquet à installer.
- Règles TikTok : la dynamite fait de la poussière et des rochers qui roulent, jamais de blessé ; la légende de S15 reste un frisson léger (lumière sombre, silhouette), rien de macabre, aucun corps.
- Pas de marque, de logo ni de nom réel peint sur les objets (pas de « Hoover », pas de « Six Companies ») ; les textes à l'écran sont dans l'habillage.

## La voix et les plans (un plan par phrase)
| Plan | Chap. | Voix | Image, en une ligne | Mondo |
|---|---|---|---|---|
| S01 | C1 | L01 « Ce barrage aurait dû mettre 125 ans… à refroidir. » | Le barrage fini dans son canyon au couchant, lac derrière, air qui tremble ; sur « refroidir », un reflet bleu glacé court sur la façade | |
| S02 | C1 | L02 « 1931 : dans un canyon brûlant, on veut arrêter le fleuve Colorado. » | Le canyon vide, fleuve brun-rouge qui gronde, brume de chaleur ; un ouvrier au bord s'éponge le front ; tampon 1931 | |
| S03 | C1 | L03 « D'abord, on le détourne dans 4 tunnels géants creusés dans la roche. » | Vue plongeante : 4 bouches de tunnels avalent le fleuve, le lit s'assèche ; « 4 TUNNELS » | |
| S04 | C1 | L04 « Des ouvriers suspendus dans le vide nettoient les falaises à la dynamite. » | Acrobates sur sangles au bout de cordes, balancement ; mèche, poussée du pied, bouffée de poussière, rochers qui roulent | |
| S05 | C2 | L05 « Puis vient le béton. Et là… gros problème. » | La benne descend au câble et déverse le premier béton au fond du canyon | oui (grimace) |
| S06 | C2 | L06 « En durcissant, le béton chauffe. Énormément. » | Gros plan : béton qui fume, air qui tremble, thermomètre qui monte au rouge ; ouvrier qui saute d'une botte sur l'autre | |
| S07 | C2 | L07 « Coulé d'un seul bloc, ce mur aurait mis 125 ans à refroidir, en se fissurant de partout. » | Monolithe qui rougeoie, compteur jusqu'à « 125 ANS », fissures sur toute la façade, morceaux qui tombent | |
| S08 | C2 | L08 « Alors les ingénieurs ont une idée : le construire… en blocs. » | Le monolithe se redécoupe en damier de colonnes de hauteurs différentes | oui (clin d'œil) |
| S09 | C3 | L09 « Plus de 200 colonnes, coulées par couches d'1,50 m. » | Chantier rapproché : colonnes décalées, nouvelle couche coulée dans un coffrage, ligne « 1,50 M » contre un ouvrier ; « 200 COLONNES » | |
| S10 | C3 | L10 « Et dans chaque couche, des tuyaux où circule de l'eau glacée. » | Coupe d'une colonne : serpentin sur chaque couche, eau bleue qui circule, béton rouge → orange → gris | |
| S11 | C3 | L11 « En plein désert, une usine fabrique 1 000 tonnes de glace par jour. » | Usine frigorifique au soleil, vapeur froide, pains de glace qui glissent ; ouvrier en sueur joue contre la glace ; « 1 000 T / JOUR » | oui (grelotte) |
| S12 | C3 | L12 « Plus de 900 kilomètres de tuyaux, noyés dans le béton. » | Barrage en transparence : réseau de tuyaux bleus qui s'allume dans tout le béton ; « 900 KM » | |
| S13 | C4 | L13 « Une fois le béton froid, on remplit les tuyaux… de béton. » | Coupe : pompe qui pousse du coulis gris dans les tuyaux, qui se remplissent un à un ; pouce levé | |
| S14 | C4 | L14 « Résultat : fini en 1935, avec 2 ans d'avance. » | Accéléré : colonnes jusqu'au sommet, façade qui se lisse, lac qui monte ; tampon 1935 ; « 2 ANS D'AVANCE » | |
| S15 | C4 | L15 « Et la légende des ouvriers coulés dans le béton ? Impossible : une couche ne faisait qu'1,50 m. » | Lumière qui s'assombrit (légende), puis normale : ouvrier debout dans une couche fraîche jusqu'à la poitrine, haussement d'épaules, il enjambe le coffrage ; « 1,50 M » ; tampon « FAUX » | |
| S16 | C4 | L16 « Et aujourd'hui encore, 90 ans plus tard… son béton continue de durcir. » | Barrage aujourd'hui au couchant, lac bleu ; poussée sur le béton ; « 90 ANS » ; petites étincelles | oui, reste pour la fin |

Hook à l'écran dès l'image 0 : **« CE BARRAGE AURAIT MIS 125 ANS À REFROIDIR »** en très gros (y ≈ 300-700), « 125 ANS » en mot-clé (il s'allume sur le mot dit).

## Le monde : axes, échelle (les MÊMES cotes pour tous les agents)
- **1 unité = 1 m.** Y vers le haut ; +X = est, +Z = sud. Un personnage regarde +Z à yaw 0. **Le fleuve coule vers le sud (+Z)** ; le barrage barre le canyon d'est en ouest, **façade aval (la belle face courbe) tournée vers +Z**, lac au nord (−Z).
- **Canyon** (Black Canyon) : fond du lit à **y = 0**, fleuve large de 60 à 80 m ; falaises presque verticales de roche volcanique brun sombre à rouille, hautes de **250 m** ; largeur au fond ≈ 110 m, en haut ≈ 300 m. Les 4 tunnels de dérivation : bouches de **15 m** de diamètre, 2 dans chaque falaise, en amont du barrage (z ≈ −150), à y ≈ 5-20.
- **Barrage d'ensemble** (vue large) : **221 m** de haut (crête à y = 221), crête de **380 m** de long entre les falaises, épaisseur 200 m à la base et 14 m en crête ; façade aval légèrement courbe (arc vers l'amont) ; voxels de **3 m** environ. **Colonnes** : 15 m × 15 m en plan, montées par **couches de 1,50 m** (en vue large, une couche = un demi-voxel : les décalages entre colonnes se lisent par hauteurs différentes, joints sombres entre colonnes).
- **Chantier rapproché** (S06, S09, S13, S15) : quelques colonnes à l'échelle humaine, voxels de **0,5 m** ou moins ; une couche = 1,50 m exactement ; coffrage de planches de 1,50 m ; les ouvriers (1,80 m) marchent sur le dessus des colonnes.
- **Humain** : la brique humaine existante à l'échelle 1 (1,8 à 1,9 m). Dans les vues larges, les ouvriers sont des points ou des silhouettes (`persos/Silhouettes.tsx`).
- **Benne** : benne à béton de 8 t (≈ 2,5 m de haut) pendue à un câble porteur tendu d'une falaise à l'autre.
- Looks : partir des looks désert du kit (`kit/saisons.ts`) : **chaleur** de midi (S02-S07 : soleil haut blanc, ocre, brume de chaleur qui tremble), **couchant** doré (S01, S14, S16), **studio** pour les coupes (S10, S13 : fond sombre chaud, lumière de maquette). Le béton frais est gris foncé et luisant, le béton sec gris clair beige. Chaque décor exporte ses looks.

## Les risques de cette vidéo
- **Le barrage illisible** : en vue large il doit se lire en 1 s (forme courbe, crête, lac derrière, canyon). Lumière rasante, ombres franches dans les joints des colonnes, jamais une masse grise plate.
- **Tout beige/brun** : canyon, béton et désert se fondent. Séparer par la lumière (béton plus clair, roche plus sombre et rouille, ciel bleu profond, eau brun-rouge puis bleu), contre-jour, brume.
- **Chaleur et froid lisibles** : rouge/orange et air qui tremble pour la chaleur ; bleu glacé lumineux pour l'eau des tuyaux et la glace. Ces deux couleurs sont le fil rouge visuel.
- **Rythme** : 16 plans en 68 s, un seul sujet clair par plan.

## Qui fait quoi (ne touche qu'à TES fichiers ; n'édite jamais `src/Root.tsx`, `timing.ts`, ni le fichier d'un autre)
| Agent | Fichiers | Exports attendus (noms imposés) | Composition de test |
|---|---|---|---|
| canyon | `src/blocs/hoover/decors/Canyon.tsx`, `decors/BarrageEnsemble.tsx` + `decors/canyon/` | `Canyon` (falaises, fleuve à l'eau du kit brun-rouge qui gronde avec écume, prop `assechement` 0…1 qui fait baisser et disparaître l'eau du lit, 4 `tunnels` dont les bouches avalent l'eau, câble porteur tendu entre les falaises, petites rampes et cabanes de chantier sur les rebords, prop `lac` 0…1 niveau du lac en amont du barrage ; le barrage s'y pose par `barrage`), `BarrageEnsemble` (props `progres` 0…1 : les colonnes montent par couches, chacune à sa hauteur, en damier décalé ; `lisse` 0…1 : la façade finie se lisse ; `monolithe` 0…1 : bloc unique sans joints ; `chaleur` 0…1 : rougeoiement ; `fissures` 0…1 : fissures noires qui courent avec des morceaux qui tombent ; `transparence` 0…1 : béton qui devient verre fumé et laisse voir un réseau de tuyaux ; `tuyauxAllumes` 0…1 : les tuyaux bleus s'allument par vagues ; `reflet` 0…1 : reflet bleu glacé qui court sur la façade (S01) ; `etincelles` 0…1 (S16)), `Benne` (benne pendue au câble, `descente` 0…1, `vidage` 0…1 avec coulée de béton), `LOOK_CANYON_CHALEUR`, `LOOK_CANYON_COUCHANT`, `REPERES_CANYON` (caméras conseillées S01, S02, S03, S04, S05, S07-S08, S12, S14, S16 ; place des ouvriers sur les rebords et la falaise de S04) | `HooverTestCanyon` → `tests/TestCanyon.tsx` |
| chantier | `src/blocs/hoover/decors/Chantier.tsx`, `decors/ColonneCoupe.tsx` + `decors/chantier/` | `Chantier` (dessus du barrage en construction à l'échelle humaine : 6 à 9 colonnes de hauteurs décalées, joints, coffrage de planches de 1,50 m autour de la colonne en cours, prop `coulee` 0…1 : la couche fraîche monte dans le coffrage, gris foncé luisant ; `fumee` 0…1 : vapeur de chaleur et air qui tremble ; tuyaux d'un pouce posés en serpentin sur le dessus de la couche ; falaise en fond ; câble et benne au-dessus ; repères : dessus de la colonne en cours, place de 3 ouvriers, point de vue de S06, S09, S15), `ColonneCoupe` (S10, S13 : colonne en coupe, look studio : couches empilées de 1,50 m, serpentin dans chaque couche ; `froid` 0…1 : l'eau bleue glacée circule (flux visible) et le béton passe du rouge-orange chaud au gris, couche par couche ; `remplissage` 0…1 : coulis gris qui chasse l'eau, tuyau par tuyau ; pompe à manivelle et tuyau d'arrivée sur le côté), `LOOK_CHANTIER_CHALEUR`, `LOOK_STUDIO_COUPE` | `HooverTestChantier` → `tests/TestChantier.tsx` |
| persos | `src/blocs/persos/` (EXTENSION de l'humain : tenues `ouvrier1931`, `acrobate`, `ingenieur1931` dans `humain/hoover.ts`, méthode de `humain/chicago.ts`) + `src/blocs/hoover/objets/Outils.tsx` | Tenue `ouvrier1931` (chemise à manches retroussées, salopette, casque rigide rond « bouilli » noir, bottes ; 3 variantes de teintes), `acrobate` (même tenue + baudrier-sangle assis au bout d'une corde), `ingenieur1931` (chemise blanche, cravate, gilet, chapeau mou, plan roulé) ; gestes : s'éponger le front (chaleur, gouttes), sauter d'une botte sur l'autre (sol brûlant), suspendu à une corde (balancement, pousser la falaise du pied), marteau-piqueur (vibrations, éclats), allumer une mèche et s'écarter en se balançant, tasser le béton avec les bottes (« piétiner »), coller la joue contre un pain de glace (soulagement), grelotter, lever le pouce, debout dans le béton jusqu'à la poitrine puis hausser les épaules et enjamber le coffrage, idée (geste `idee` existant) pour l'ingénieur qui montre un plan ; objets : `Corde` (de la crête au baudrier), `MarteauPiqueur`, `BatonDynamite` (mèche qui grésille) ; repères de mains | `HooverTestPersos` → `tests/TestPersos.tsx` |
| objets | `src/blocs/hoover/objets/UsineGlace.tsx`, `objets/Effets.tsx` + `objets/glace/` | `UsineGlace` (bâtiment frigorifique de tôle et de brique au bord du canyon en plein soleil, grosses cuves et tuyaux, vapeur froide blanche qui coule des portes, pains de glace bleutés qui glissent sur une rampe à intervalles réguliers, `debit` 0…1), `PainGlace` (pain de glace translucide qui fume de froid, gouttes), `Explosion` (bouffée de poussière de dynamite en cubes + rochers qui roulent et rebondissent, `t` 0…1, sans flamme spectaculaire), `AirChaud` (calque d'air qui tremble au-dessus d'une surface, `force` 0…1 : distorsion légère, utilisable dans les chapitres), `Etincelles` (petits éclats qui scintillent sur le béton, S16) ; réutiliser et ÉTENDRE si besoin le `Thermometre` de `src/blocs/tunnel/objets/index` (notice `notices/terre-coupe.md`, règle 2 bis) | `HooverTestObjets` → `tests/TestObjets.tsx` |
| habillage | `src/blocs/hoover/Habillage.tsx` + `src/blocs/hoover/habillage/*` (en réutilisant `chicago/habillage/index`, `poissonglobe/habillage/index`, `tunnel/habillage/index`, `pont/habillage/index`, `parachute/habillage/index` SANS les modifier) | `Habillage` (hook « CE BARRAGE AURAIT MIS 125 ANS À REFROIDIR », « 125 ANS » en mot-clé, pastille `SERIE_CHANTIERS`, sous-titres L01 à L16, filigrane), `TEXTES`, `TamponAnnee` réglé (« 1931 », « 1935 »), `EtiquetteTunnels` (« 4 TUNNELS »), `CompteurAnnees` piloté (« 1 → 125 ANS », rouge qui chauffe), `LigneMetres` réglée verticale (« 1,50 M »), `CompteurColonnes` (« 200 COLONNES »), `CompteurGlace` (« 1 000 T / JOUR », icône pain de glace), `LigneKm` réglée (« 900 KM »), `EtiquetteAvance` (« 2 ANS D'AVANCE »), `TamponFaux` (« FAUX », rouge, de travers), `CompteurAnnees` réutilisé pour « 90 ANS » ; lettrage avec « À », « É », « ' », « , », « / » | `HooverTestHabillage` → `tests/TestHabillage.tsx` |
| sons | `audio/hoover_sons.py`, `public/blocs/hoover/son/*`, `src/blocs/hoover/sons.json` | catalogue des sons + musique (épique de chantier, cuivres sourds et percussions de métal : tension au début, malice au milieu, triomphe puis chaleur à la fin, en sourdine sous la voix) | — |
| chapitre Cn | `src/blocs/hoover/chapitres/Cn.tsx` + `chapitres/cn/*` | `Cn` (f = image GLOBALE), `CUES_Cn` | `HooverCn` (seul) et `HooverCnHabille` (avec le calque global) |
| mixage | `audio/hoover_mix.py`, `public/blocs/hoover/mix.wav` | — | — |
| assemblage | `src/blocs/hoover/HooverLong.tsx`, `timing.ts` (GAP_MIN seulement) | `HooverLong` | `HooverLong` |
| miniature | `src/blocs/hoover/Miniature.tsx` | `HooverMiniature` | `HooverMiniature` |

Toutes ces compositions sont déjà déclarées dans `src/Root.tsx` avec des fichiers provisoires : remplace le contenu de TON fichier en gardant le nom exporté. Il y a **4 chapitres** : C1 (S01, S02, S03, S04), C2 (S05, S06, S07, S08), C3 (S09, S10, S11, S12), C4 (S13, S14, S15, S16). Chaque décor ou objet s'ajoute à `src/blocs/hoover/decors/index.ts` / `objets/index.ts` : ces deux fichiers d'index sont PARTAGÉS, chaque agent n'y AJOUTE que ses propres lignes `export … from`, sans toucher aux autres.

**Chaque agent de brique écrit sa notice** `src/blocs/notices/<brique>.md` (API exacte, exemple, limites ; courte) et ajoute sa ligne à `src/blocs/CATALOGUE.md` (une ligne, sans réécrire le reste du fichier).

**Si tu ÉTENDS une brique existante** (nouveau geste, option, variante, tenue, même dans un fichier à part) : mets aussi à jour la ligne de CETTE brique dans `src/blocs/CATALOGUE.md` (ce qu'elle sait faire désormais, « vidéo 10 ») et ajoute une section « Ajouts de la vidéo 10 » à SA notice (`src/blocs/notices/<brique>.md`, ex. `notices/humain.md`), API exacte (règle n° 2 bis du catalogue).

## Minutage (`src/blocs/hoover/timing.ts`)
- `VOIX` (phrases placées, avec `mots` minutés et `affiche`), `SHOTS` (S01…S16), `CHAPITRES` (C1…C4), `FIN_MARQUE`, `DURATION`, `motAt(id, i)`, `motDe(id, 'fragment')`, `finMot`, type `Cue`.
- **Aucun numéro d'image en dur** : tout suit SHOTS / VOIX / motAt / motDe. Exemples : motDe('L01', 'refroidir'), motDe('L03', 'tunnels'), motDe('L04', 'dynamite'), motDe('L05', 'problème'), motDe('L06', 'Énormément'), motDe('L07', 'fissurant'), motDe('L08', 'blocs'), motDe('L10', 'glacée'), motDe('L11', 'glace'), motDe('L13', 'béton', 1), motDe('L15', 'Impossible'), motDe('L16', 'durcir').
- Seul l'assemblage modifie `timing.ts` (les silences `GAP_MIN`). Un chapitre qui a besoin de plus d'air le demande dans son rapport.

## Vérifier son travail (obligatoire) — et ménager le disque
- **Chaque lancement de Remotion laisse environ 0,5 Go dans le dossier temporaire** : regroupe tes images fixes dans UN lancement avec un script du genre de `out/blocs/tunnel/c1/stills.mjs` (il empaquette une fois, rend plusieurs images, puis supprime son empaquetage) ; recopie-le dans ton dossier `out/blocs/hoover/<toi>/` et adapte-le. Ne supprime rien d'autre dans le dossier temporaire.
- Une séquence : `npx remotion render src/index.ts <Composition> out/blocs/hoover/<dossier>/<nom>.mp4 --gl=angle --concurrency=2 --log=error`, puis une planche : `ffmpeg -y -v error -i <mp4> -vf "fps=4,scale=216:-1,tile=8x5" -frames:v 1 <planche>.png`. `--gl=angle` est obligatoire. Plusieurs agents rendent en même temps.
- REGARDE tes images (outil Read) et corrige ; deux itérations. Laisse une planche de synthèse `out/blocs/hoover/<ta brique ou ton chapitre>/planche.png`.
- Juger sans complaisance, comme un spectateur exigeant sur téléphone.
- Rapport final : court, factuel (chemins, API exacte avec les props, constantes exportées, limites connues). Il est lu par d'autres agents.

## Goûts de l'utilisateur (non négociables)
- **Jamais de personnage figé** : écrasement et étirement de 15 à 20 %, anticipation, rebonds amortis, suivi décalé, regards et clignements fréquents, petits effets (poussière, gouttes de sueur, vapeur, éclats), caméra qui vit. Dans un groupe, chacun est décalé d'un temps.
- Personnages **simples**, grand visage pixel lisible, expressions par textures.
- **La lumière est le levier n° 1** : sources visibles, ombres longues et douces, ombrage des recoins, brume colorée, halo, profondeur de champ en gros plan. Référence : « un film tourné dans un monde en blocs avec un shader pack », jamais « un jeu mobile ».
- Pas de plan « figurines » : en plan moyen le sujet occupe au moins 25 % de la largeur ; pas de masse sombre sans fonction ; pas de personnages qui se chevauchent ou se traversent ; rien d'enterré par erreur ; ce qui ne vole pas repose sur le sol.
- Pas de trou de plus de 0,8 s sans voix NI mouvement NI son marquant.

## Organisation de l'écran (calques 2D par-dessus la 3D)
- Pastille de série « CHANTIERS » en haut à gauche (y ≈ 130-200). Hook en haut pendant S01 (y ≈ 300-700). Filigrane de la chaîne : voir la règle de placement dans `src/blocs/marque/Filigrane.tsx` (ne rien poser d'important dans son coin).
- Sous-titres mot par mot : bande y ≈ 1180-1420. **Ni visage, ni Mondo, ni action principale dans cette bande** pendant que la voix parle (cadrer le sujet entre y ≈ 500 et 1150).
- Zones sûres : 120 px en haut, 350 px en bas, 140 px à droite.
- Un seul calque d'information par plan (celui du storyboard). Tout texte est vérifié lettre par lettre en taille téléphone (dans une police pixel, C, O, G, Q, E se confondent vite).

## Conventions de code (rappel du kit)
- Tout est une fonction pure du numéro d'image : pas de `Math.random`, pas de `Date`, pas d'animation par `useFrame`.
- `VoxelWorld` met les maillages en cache par grille : mémoriser la `Grid` au niveau du module et réutiliser la MÊME instance d'un plan à l'autre. Ne jamais reconstruire un maillage à chaque image : ce qui bouge (colonnes qui montent, béton qui monte, eau qui baisse) se déplace par une transformation de groupe, par uniforms de shader ou par petits maillages qui apparaissent (méthode de `src/blocs/pyramide/decors/Pyramide.tsx` et de `src/blocs/poissonglobe/decors/fond/sable.ts`).
- Code et commentaires en français, TypeScript strict, composants React fonctionnels, style du projet.
- Polices installées : `@fontsource/pixelify-sans`, `silkscreen`, `press-start-2p`, `rubik`, `lilita-one`.
- **Ton code doit compiler à tout moment** (`npx tsc --noEmit -p .` avant chaque rendu) : tous les agents partagent le même projet, un fichier cassé bloque les rendus des autres. Si une erreur vient d'un fichier qui n'est pas à toi, attends une minute et réessaie ; ne corrige jamais le fichier d'un autre, signale-le dans ton rapport.

## Pièges connus
- ThreeCanvas + effets : image vide au premier rendu, corrigé par `AdvanceAfterEffects` dans `kit/Stage.tsx` (ne pas l'enlever).
- Le minutage des mots est précis à ±0,1 s : caler les actions sur le début du mot, pas plus fin.
- Points faibles des vidéos précédentes à ne pas refaire : tiers bas de l'image vide, noir ou uni ; mur sans relief plein cadre ; « C » lu « O » ; plan figurines ; texture « moquette » ; milieu de vidéo trop calme ; sujets petits et haut placés ; plan trop orange ou trop beige.
- Sous Windows, `import '../habillage'` se résout sur `Habillage.tsx` : importer `'../habillage/index'`.
- Deux faces dans le même plan clignotent : décaler d'un bloc ou de quelques centimètres (béton et coffrage, colonnes voisines, eau et lit).
- Des décors gardent des éléments même masqués : vérifier le cadre.
- Les très grandes scènes (canyon de 250 m) : régler `near`/`far` de la caméra et la brume pour éviter le scintillement de profondeur.
- Ne jamais faire `cd` dans un sous-dossier.
