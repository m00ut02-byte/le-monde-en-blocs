# Vidéo 3 « les castors parachutés » — contrat commun des agents

## Le but
Un short vertical d'environ 42 s (1080×1920, 30 i/s) pour la chaîne **« Le Monde en Blocs »** (@lemondeenblocs), série **ANIMAUX** : « En 1948, l'Idaho a parachuté des castors depuis un avion. » Tout est rendu en code (Remotion + Three.js) en **style blocs** (textures maison), éclairé comme un film. Ton : une histoire vraie racontée comme une comédie tendre ; le héros est Geronimo, un vieux castor blasé. Les vidéos 1 (`src/blocs/barrage/`) et 2 (`src/blocs/pyramide/`) servent de modèles techniques.

Documents à lire avant de travailler :
1. ce contrat ;
2. `src/blocs/parachute/STORYBOARD.md` : le détail de chaque plan. **Il fait foi pour ton plan**, sauf là où ce contrat dit autre chose ;
3. `src/blocs/CATALOGUE.md` : les briques existantes et leurs notices (`src/blocs/notices/`). **On réutilise et on étend, on ne refait pas** ;
4. `src/blocs/castor/CONTRAT.md` et `src/blocs/notices/kit.md` : le kit 3D (`src/blocs/kit/`), ses conventions et ses pièges ;
5. `src/blocs/parachute/timing.ts` : le minutage (source unique de vérité).

## Décisions de l'utilisateur (elles priment sur tout)
- Sujet, texte et storyboard validés le 12/10/2026. Personne ne lui pose de question : chacun tranche et note ses choix dans son rapport.
- Mondo est **guide à 4 moments** : L01 (accroche), L03 (« Pourquoi ? »), L08 (il présente Geronimo), L11 (chute, il reste pour la fin de marque). Absent ailleurs. Brique `src/blocs/marque/guide/`, notice `src/blocs/notices/mondo.md`.
- Voix : ElevenLabs, prise faite (`public/blocs/parachute/voix_eleven/narration.mp3`), découpée (`public/blocs/parachute/voix/L01…L11.wav`, `src/blocs/parachute/voix.json`). **Ne jamais appeler ElevenLabs, ne jamais lire le fichier `.env`.**
- Fin de marque identique à chaque vidéo (module `src/blocs/marque` : `FinDeVideo`, `CUES_FIN`), posée par l'assemblage après le dernier plan.
- Gratuit et local : aucun téléchargement, aucun service en ligne, aucun paquet à installer.
- Vérification des faits légère : pas de source ni de précaution à l'écran ; s'en tenir aux textes du storyboard.

## La voix et les plans (un plan par phrase)
| Plan | Chap. | Voix (texte affiché) | Image, en une ligne | Mondo |
|---|---|---|---|---|
| S01 | C1 | L01 « En 1948, l'Idaho a parachuté des castors depuis un avion. » | Plein ciel : un castor dans sa caisse sous un parachute, tampon « 1948 », l'avion passe et d'autres parachutes s'ouvrent | oui : pointe le castor, sursaute |
| S02 | C1 | L02 « 76 castors, lâchés en pleine montagne. » | Grand recul sur la vallée : une ribambelle de parachutes, compteur jusqu'à 76, un premier touche l'herbe | |
| S03 | C2 | L03 « Pourquoi ? Près des maisons, ils inondaient tout. » | Chalet les pieds dans l'eau, barrage derrière, castor fier, habitant qui patauge ; étiquette « McCALL, IDAHO » | oui : surgit sur « Pourquoi ? », pointe le chalet |
| S04 | C2 | L04 « Il fallait les emmener loin, là où aucune route ne va. » | Maquette vue de haut : la route s'arrête net, le pointillé continue par-dessus les montagnes jusqu'à la vallée ; « AUCUNE ROUTE » | |
| S05 | C2 | L05 « À dos de mule ? Les castors surchauffaient, les mules paniquaient. » | Gag : castor en sueur dans sa caisse sur la mule, puis la mule renifle, rue et détale, le garde court derrière | |
| S06 | C3 | L06 « Mais des parachutes de la guerre, il en restait plein. » | Hangar : le tas de parachutes « SURPLUS · 1945 » dégringole sur le garde, sa tête ressort, ampoule | |
| S07 | C3 | L07 « Un garde invente une caisse qui s'ouvre toute seule au sol. » | Plan technique (look studio) : la caisse descend, touche la table, s'ouvre comme une valise ; « S'OUVRE À L'ATTERRISSAGE » | |
| S08 | C4 | L08 « Son testeur : un vieux castor, Geronimo, largué encore et encore. » | Terrain d'aviation : trois largages de plus en plus courts, Geronimo de plus en plus blasé ; « ESSAI N° 1, 2, 3 » | oui : présente Geronimo, suit les chutes de la tête |
| S09 | C4 | L09 « À la fin, il retournait tout seul dans sa caisse. » | Gros plan : Geronimo soupire, remonte dans la caisse, bras croisés, regard caméra ; le garde reste les mains vides | |
| S10 | C5 | L10 « Bilan : un seul castor perdu sur 76. » | La vallée au matin : caisses ouvertes, parachutes affaissés, castors qui filent au ruisseau ; « 75 SUR 76 · ARRIVÉS VIVANTS » | |
| S11 | C5 | L11 « Et Geronimo ? Premier à sauter pour de bon, avec trois femelles. » | Écho de S01 : Geronimo calme et fier sous son parachute, trois autres autour ; atterrissage, barrage neuf, clin d'œil | oui : descend accroché à sa lune, reste pour la fin |

Fil rouge : **la caisse sous son parachute** (image 0 et dernière séquence se répondent : le castor affolé de S01, Geronimo serein en S11), **Geronimo** (reconnaissable partout : pelage grisonnant, moustaches blanches) et **le « clac » de la caisse qui s'ouvre** (leitmotiv sonore).

Hook à l'écran dès l'image 0 : **« 1948 : DES CASTORS EN PARACHUTE »** en très gros (y ≈ 300-700).

## Justesse (légère, mais ne pas montrer de contresens)
- Époque : 1948, Idaho (États-Unis), montagne en été (août) : conifères, prairie, ruisseau, sommets rocheux, pas de neige au sol. Aucun objet moderne (pas de téléphone, de plastique, de véhicule récent).
- L'avion : petit bimoteur à hélices des années 1940, vu de dessous ou de loin. La caisse : bois clair, deux moitiés à charnières tenues fermées par les sangles, trous d'aération ; elle s'ouvre quand elle touche le sol. Parachute : toile blanche ronde.
- Le garde (service de la faune) : chemise kaki, pantalon sombre, chapeau à larges bords. Jamais d'arme.
- Aucun castor blessé ni mort à l'image : « un seul castor perdu » reste un chiffre (S10 montre ceux qui arrivent).
- Textes à l'écran : exactement ceux du storyboard.

## Le monde : axes, échelle
- 1 bloc = 1 unité ≈ 1 mètre pour les décors ; Y vers le haut ; +X = est, +Z = sud. Un personnage regarde +Z à yaw 0. L'humain mesure 1,9 ; le castor et Mondo : voir leurs notices.
- La caisse est à l'échelle du castor (il y tient assis, tête et pattes avant qui dépassent quand elle est entrouverte) ; la toile fait environ 4 fois la largeur de la caisse.
- Looks : ceux du kit (`kit/saisons.ts`) : été / heure dorée pour la montagne, studio pour S07, maquette pour S04 ; à fondre avec `mixLook`.

## Goûts de l'utilisateur (non négociables)
- **Jamais de personnage figé** : écrasement et étirement de 15 à 20 %, anticipation, rebonds amortis, suivi décalé, regards et clignements fréquents, petits effets (poussière, éclats), caméra qui vit. Dans un groupe, chacun est décalé d'un temps.
- Personnages **simples**, grand visage pixel lisible, expressions par textures.
- **La lumière est le levier n° 1** : soleil bas, ombres longues et douces, ombrage des recoins, brume dorée, halo, profondeur de champ en gros plan. Référence : « un film tourné dans un monde en blocs avec un shader pack », jamais « un jeu mobile ».
- **Contre le ciel vide** (le risque n° 1 de cette vidéo : plusieurs plans sont en plein ciel) : toujours des nuages en blocs à plusieurs profondeurs, un bout de montagne ou de forêt en bas du cadre, un parachute ou l'avion en arrière-plan ; jamais un aplat bleu derrière le sujet. Au sol : une face au soleil et une face à l'ombre, des ombres portées, deux tuiles mélangées (pas d'effet moquette).
- Pas de plan « figurines » : en plan moyen le sujet occupe au moins 25 % de la largeur ; pas de masse sombre sans fonction ; pas de personnages qui se chevauchent ou se traversent ; rien d'enterré ni de flottant.
- Pas de trou de plus de 0,8 s sans voix NI mouvement NI son marquant.

## Organisation de l'écran (calques 2D par-dessus la 3D)
- Pastille de série « ANIMAUX » en haut à gauche (y ≈ 130-200). Hook en haut pendant S01 (y ≈ 300-700). Filigrane de la chaîne : voir la règle de placement dans `src/blocs/marque/Filigrane.tsx` (ne rien poser d'important dans son coin).
- Sous-titres mot par mot : bande y ≈ 1180-1420. **Ni visage, ni Mondo, ni action principale dans cette bande** pendant que la voix parle (cadrer le sujet entre y ≈ 500 et 1150).
- Zones sûres : 120 px en haut, 350 px en bas, 140 px à droite.
- Un seul calque d'information par plan (celui du storyboard). Tout texte est vérifié lettre par lettre en taille téléphone (dans une police pixel, C, O, G, Q, E se confondent vite).

## Minutage (`src/blocs/parachute/timing.ts`)
- `VOIX` (phrases placées, avec `mots` minutés et `affiche`), `SHOTS` (S01…S11), `CHAPITRES` (C1…C5), `FIN_MARQUE`, `DURATION`, `motAt(id, i)`, `motDe(id, 'fragment')`, `finMot`, type `Cue`.
- **Aucun numéro d'image en dur** : tout suit SHOTS / VOIX / motAt / motDe. Une action « sur un mot » est calée avec `motDe`. Les nombres sont affichés en chiffres : `motDe('L01', '1948')`, `motDe('L02', '76')`.
- Seul l'assemblage modifie `timing.ts` (les silences `GAP_MIN`). Un chapitre qui a besoin de plus d'air le demande dans son rapport.

## Qui fait quoi (ne touche qu'à TES fichiers ; n'édite jamais `src/Root.tsx`, `timing.ts`, ni le fichier d'un autre)
| Agent | Fichiers | Exports attendus (noms imposés) | Composition de test |
|---|---|---|---|
| objets | `src/blocs/parachute/objets/*` | `CaisseParachute` (caisse + sangles + toile ; props d'ouverture de la caisse 0…1, de gonflement de la toile 0…1, de balancement, d'affaissement au sol), `Caisse` (seule), `Avion` (hélices qui tournent), `TasParachutes`, `Ampoule`, + les repères utiles (où s'assoit le castor) | `ParachuteTestObjets` → `parachute/tests/TestObjets.tsx` |
| mule | `src/blocs/persos/Mule.tsx` (+ `persos/mule/*`) | `Mule` (marche chargée de deux caisses, renifle, yeux exorbités, rue, détale ; bât avec deux emplacements de caisse exportés) | `ParachuteTestMule` → `tests/TestMule.tsx` |
| castor | `src/blocs/castor/*` (API existante conservée, props facultatives) | nouvelles actions du `Castor` : assis dans une caisse (vent dans les joues et les oreilles, yeux ronds), surchauffe (langue tirée, gouttes, s'évente de la queue), soupir, demi-tour et grimpe, assis bras croisés regard caméra, blasé (3 niveaux), fier ; variante `geronimo` (pelage grisonnant, moustaches blanches) | `ParachuteTestCastor` → `tests/TestCastor.tsx` |
| garde | `src/blocs/persos/*` (API existante conservée ; ne pas toucher `Mule.tsx`) | `Humain` avec `tenue: 'garde'` (chemise kaki, chapeau à larges bords qui peut s'envoler) et les actions : courir, ouvrir une porte, enseveli puis tête qui ressort, idée, mains tendues dans le vide ; l'habitant de S03 = tenue existante qui patauge | `ParachuteTestGarde` → `tests/TestGarde.tsx` |
| décors nature | `src/blocs/parachute/decors/Vallee.tsx`, `Chalet.tsx`, `Ciel.tsx`, `Sentier.tsx` (+ `decors/nature/*`) | `Vallee` + `REPERES_VALLEE` (prairie d'atterrissage, ruisseau, emplacement du barrage neuf, sommets ; sert à S02, S10, S11 ; en étendant le monde du barrage), `ChaletInonde` + `REPERES_CHALET` (niveau d'eau pilotable), `CielNuages` (nuages en blocs à plusieurs profondeurs pour S01 et S11), `Sentier` + `REPERES_SENTIER` (sentier de montagne en plein soleil pour S05) | `ParachuteTestDecorsNature` → `tests/TestDecorsNature.tsx` |
| décors intérieurs | `src/blocs/parachute/decors/Hangar.tsx`, `Terrain.tsx`, `Maquette.tsx`, `TableStudio.tsx` (+ `decors/interieurs/*`) | `Hangar` + `REPERES_HANGAR` (porte qui s'ouvre, place du tas), `TerrainAviation` + `REPERES_TERRAIN` (herbe rase, manche à air, hangar au fond), `MaquetteRoute` + `REPERES_MAQUETTE` (lac et chalet, route qui s'arrête + panneau, montagnes, vallée ; pointillé pilotable 0…1), `TableStudio` + `REPERES_TABLE` | `ParachuteTestDecorsInterieurs` → `tests/TestDecorsInterieurs.tsx` |
| habillage | `src/blocs/parachute/Habillage.tsx` + `parachute/habillage/*` (en réutilisant `src/blocs/pyramide/habillage/` sans le modifier) | `Habillage` (hook, pastille ANIMAUX, sous-titres, filigrane), `CompteurCastors`, `CompteurEssais`, + réexport des calques réutilisés (étiquette, tampon) | `ParachuteTestHabillage` → `tests/TestHabillage.tsx` |
| sons | `audio/parachute_sons.py`, `public/blocs/parachute/son/*`, `src/blocs/parachute/sons.json` | catalogue des sons + musique | — |
| chapitre Cn | `src/blocs/parachute/chapitres/Cn.tsx` + `chapitres/cn/*` | `Cn` (f = image GLOBALE), `CUES_Cn` | `ParachuteCn` (seul) et `ParachuteCnHabille` (avec le calque global) |
| mixage | `audio/parachute_mix.py`, `public/blocs/parachute/mix.wav` | — | — |
| assemblage | `src/blocs/parachute/ParachuteLong.tsx`, `timing.ts` (GAP_MIN seulement) | `ParachuteLong` | `ParachuteLong` |
| miniature | `src/blocs/parachute/Miniature.tsx` | `ParachuteMiniature` | `ParachuteMiniature` |

Toutes ces compositions sont déjà déclarées dans `src/Root.tsx` avec des fichiers provisoires : remplace le contenu de TON fichier en gardant le nom exporté.

**Chaque agent de brique écrit sa notice** `src/blocs/notices/<brique>.md` (API exacte, exemple, limites) et ajoute sa ligne à `src/blocs/CATALOGUE.md` (une ligne, sans réécrire le reste du fichier).

## Conventions de code (rappel du kit)
- Tout est une fonction pure du numéro d'image : pas de `Math.random`, pas de `Date`, pas d'animation par `useFrame`.
- `VoxelWorld` met les maillages en cache par grille : mémoriser la `Grid` au niveau du module et réutiliser la MÊME instance d'un plan à l'autre. Ne jamais reconstruire un maillage à chaque image : une structure qui grandit = un petit maillage par tronçon qui apparaît (méthode de `src/blocs/barrage/chapitres/c4/mondeAccelere.ts`).
- Code et commentaires en français, TypeScript strict, composants React fonctionnels, style du projet.
- Polices installées : `@fontsource/pixelify-sans`, `silkscreen`, `press-start-2p`, `rubik`, `lilita-one`.
- **Ton code doit compiler à tout moment** (`npx tsc --noEmit -p .` avant chaque rendu) : tous les agents partagent le même projet, un fichier cassé bloque les rendus des autres. Si une erreur vient d'un fichier qui n'est pas à toi, attends une minute et réessaie ; ne corrige jamais le fichier d'un autre, signale-le dans ton rapport.

## Vérifier son travail (obligatoire)
- Une image : `npx remotion still src/index.ts <Composition> out/blocs/parachute/<dossier>/<nom>.png --frame=<n> --gl=angle --log=error`, puis la REGARDER (outil Read) et corriger. `--gl=angle` est obligatoire.
- Une séquence : `npx remotion render src/index.ts <Composition> out/blocs/parachute/<dossier>/<nom>.mp4 --gl=angle --concurrency=2 --log=error`, puis une planche : `ffmpeg -y -v error -i <mp4> -vf "fps=4,scale=216:-1,tile=6x4" -frames:v 1 <planche>.png`. Plusieurs agents rendent en même temps : `--concurrency=2`, et préférer les images fixes aux longues séquences.
- Range tes images de contrôle dans `out/blocs/parachute/<ta brique>/`.
- Juger sans complaisance, comme un spectateur exigeant sur téléphone ; au moins deux itérations sur ce que tu vois.
- Rapport final : factuel et précis (chemins exacts, API exacte avec les props, constantes exportées, images de contrôle, limites connues). Il est lu par d'autres agents.

## Pièges connus
- ThreeCanvas + effets : image vide au premier rendu, corrigé par `AdvanceAfterEffects` dans `kit/Stage.tsx` (ne pas l'enlever).
- Mondo en décor : sans lampes locales et avec trop de halo, son bleu vire au violet sous un soleil chaud (voir `src/blocs/marque/banniere/`).
- Le minutage des mots est précis à ±0,1 s : caler les lèvres et les actions sur le début du mot, pas plus fin.
- Points faibles des vidéos 1 et 2 à ne pas refaire : tiers bas de l'image vide, noir ou uni ; mur sans relief plein cadre ; « C » lu « O » ; plan figurines ; texture « moquette » ; milieu de vidéo trop calme.

