# Notice « ouest-1911 » : l'Ouest de 1911, le train, la boutique du croque-mort, le cercueil, la charrette (vidéo 7)

Flash-back d'Elmer McCurdy (S04 à S08). Monde : 1 unité = 1 m, Y en haut, +X = est, +Z = sud, sol à y = 0. Vérifié sur 3 séries de 10 images fixes avec des pavés de 1,9 à la place des personnages. Planche : `out/blocs/mccurdy/ouest/planche.png` (vues 0 à 9 du banc `McCurdyTestOuest`, `src/blocs/mccurdy/tests/TestOuest.tsx` ; exploration : `--props='{"vue":3,"cam":{…}}'`). Images fixes groupées : `node out/blocs/mccurdy/ouest/stills.mjs <dossier> <images…>`.

## Imports
```tsx
import { Ouest, Boutique, REPERES_OUEST as RO, LOOK_SEPIA_COUCHANT, LOOK_GRANGE, LOOK_BOUTIQUE, FILTRE_SEPIA, Poussiere, LanterneSherif, Corbeaux } from '../decors/index';
import { Cercueil, CERCUEIL, TrainVapeur, TRAIN, Panache, Charrette, CHARRETTE } from '../objets/index';
<AbsoluteFill style={{ filter: FILTRE_SEPIA }}>            {/* conseillé sur tout le flash-back : lecture « autrefois » */}
  <Stage width={1080} height={1920} cam={cam} look={LOOK_SEPIA_COUCHANT} frame={f} {...RO.ombres(cam)}>
    <Ouest f={f} /><TrainVapeur f={f} porte={p} />
  </Stage>
</AbsoluteFill>
```

## Objets (`src/blocs/mccurdy/objets/`)
- `Cercueil { debout?, ouvert? 0…1, sansCouvercle?, f?, balance? 0…1, at?, yaw?, penche? (°), contenu?, bois? }` — hexagonal, bois sombre, satin crème, coussin, 6 poignées de laiton (elles balancent avec `balance`), couvercle à charnière sur le flanc +X (112° à `ouvert` 1). **Couché** : pivot au sol sous le centre, tête vers −Z, ouverture en haut ; `yaw 90` = tête vers −X. **Debout** : pieds au sol, tête en haut, ouverture vers +Z, fond à z = −0,275. `contenu` est dans le repère COUCHÉ (dos sur le fond, y = 0,1). `CERCUEIL` : cotes du contrat, `fondCouche`, `piedsDebout` [0, 0,075, 0,03] (Elmer debout dedans, regard +Z), `boucheDebout` (approx.), `zEpaules`. `penche` incline vers l'arrière autour du pied (les repères ne le suivent pas).
- `TrainVapeur { porte? 0…1, vapeur? 0…1 (déf. 1), roule? (rotation des roues seulement), lumieres? (déf. true), f?, at?, yaw? }` — loco noire et rouge vers +X, tender, wagon-poste centré à l'origine (porte coulissante sud qui glisse vers −X, marchepied, coffre-fort et sacs dedans, lampe), voiture de voyageurs verte aux fenêtres éclairées (x −14…−5). Panache de cubes qui monte et dérive vers −X, souffle aux cylindres. `TRAIN` : `railY` 0,27, `plancher` 1,2, `porte` [0, 1,2, 1,42], `porteLargeur` 1,6, `porteHauteur` 2, `marchepied` [0, 0,62, 1,62], `devantPorte` [0, 0, 2,6], `interieur` [0, 1,2, 0,6], `coffre`, `cheminee` [17, 4,75, 0], `x` (bornes).
- `Panache { source, f, force?, vent?, duree?, n?, taille?, graine? }` : panache de cubes réutilisable (fumée, vapeur).
- `Charrette { roule?, at?, yaw?, f?, charge?, mule?, cahots? }` — plateau à y = 1,0 (3,2 × 1,6), ridelles rouges à losanges, banc bleu, roues bleues à rayons jaunes, fanions. `roule` = distance : la charrette AVANCE d'autant vers +X local, roues et cahots suivent. `charge` est posée au centre du dessus du plateau (cercueil : `<Cercueil yaw={90} balance={…} />`). `mule` : `true` ou props de `Mule` (`{ action: 'marche', f }`) : attelée aux brancards (`CHARRETTE.mule` = [3,35, 0, 0], yaw 90), son avancée propre est compensée. `CHARRETTE` : `plateau`, `banc` (assise des forains qui filent), `arriere` (où l'on fait glisser le cercueil), `rRoue` 0,78, `roues`.

## Décors (`src/blocs/mccurdy/decors/`)
- `Ouest { f?, envol? 0…1, eclair? 0…1, lanternes?, poussiere?, facade?, herbes? }` — prairie sèche dorée (grille 161 × 161, collines au-delà de |z| ≈ 22), herbes hautes, voie ferrée le long de X (ballast, traverses, rails), poteaux télégraphiques au nord (z = −4), nuages en lames, collines lointaines ; **grange** rouge délavé à [30, 0, −52] (porte ouverte au sud, croix blanches, fenil, meules, clôture), 7 lanternes de shérifs qui vacillent (vraies lumières), 9 corbeaux sur le faîte (`envol` : départ un par un, ailes qui battent, fuite vers le sud-est et le haut) ; `eclair` : la porte s'illumine blanc-jaune et éclaire le pré (pic court conseillé : 0 → 1 → 0 en 6 images) ; **façade de la boutique** à [−40, 0, −14] (fronton, enseigne vierge, vitrines éclairées avec un cercueil exposé, trottoir de planches, auvent) sur un chemin de terre (z −12,6 … −6,6). Poussière dorée devant le wagon, la façade et la grange.
- `Boutique { f?, cercueilElmer? (déf. true), heure? (minutes depuis midi), poussiere? }` — pièce x −4,5…4,5, z −3,5…5 (ouverte au sud), plafond 3,6 à poutres ; fenêtre-vitrine à l'ouest (soleil couchant + poussière), comptoir dessous (lampe à pétrole qui vacille, caisse, registre), horloge à balancier qui bat la seconde, 3 cercueils fermés debout au fond, un couché sur tréteaux, vitrine d'urnes, tapis, chaise ; **coin d'Elmer** au nord-est : cercueil dressé ouvert sans couvercle (yaw −35, penche 5°), pancarte VIERGE au-dessus (texte à poser en 2D), bougeoir.
- `Poussiere { centre, etendue, f, n?, couleur?, taille?, force? }`, `LanterneSherif { at, f, graine?, piquet?, force?, portee? }` (exportée sous ce nom par l'index des décors ; `Lanterne` de l'index des objets est celle de Mondo), `Corbeaux { liste, envol, f, fuite?, taille? }` : réutilisables.
- Looks : `LOOK_SEPIA_COUCHANT` (soleil à l'OSO à 8°, ciel ambre), `LOOK_GRANGE` (crépuscule orange et indigo, quelques étoiles), `LOOK_BOUTIQUE` (intérieur, soleil par la fenêtre ouest) ; `FILTRE_SEPIA` (CSS) ; `hauteurOuest(x, z)`.

## `REPERES_OUEST`
`ySol`, `hauteurSol`, `voie`, `train` (= `TRAIN` + `at` [0, 0, 0]), `elmer { depart [−4,5, 0, 3,2], devantPorte, marchepied, dansWagon, ressortie [0,4, 0, 2,9] }`, `grange { at, porte, lanternes[7], sherifs[3], sherifsYaw 180, corbeaux }`, `facade { at, porte (seuil, y 0,3), trottoirY, croqueMort, forains[2], charrette { at, yaw 0 }, sortie }`, `charrette` (= `CHARRETTE`), `boutique` (= `BOUTIQUE` : `coinElmer { at [3,35, 0, −2,45], yaw −35 }`, `piedsElmer`, `elmerYaw`, `boucheElmer`, `pancarte`, `croqueMort` (S06, devant l'horloge), `croqueMortS07`, `horloge`, `cadran`, `comptoir`, `file[5]`, `fileYaw` 145), `looks`, `ombres(cam)`.

| Caméra | pos → cible, focale | Cadre |
|---|---|---|
| `s04Large` | [30, 2, −16] → [0, 3,5, 6], 54° | depuis le NORD, contre-jour : soleil couchant à gauche, loco et panache (train petit : ouverture seulement) |
| `s04` | [−3,8, 1,25, 7,8] → [0,4, 2, 1,2], 44° | trois quarts sud-ouest sur la porte du wagon ; Elmer ≥ 25 % de la largeur |
| `s05Wagon` | [1,6, 1,55, 6,2] → [0, 1,85, 1,4], 40° | Elmer ressort par la porte (plan rapproché) |
| `s05Grange` | 26 au sud de la grange → la porte, 46° | grange au crépuscule, lanternes, shérifs |
| `s05Loin` | 40 au sud, 38° | « de loin » : éclair et envol |
| `s06` | [0,6, 1,55, 3,6] → [−0,6, 1,5, −2,2], 44° | croque-mort devant l'horloge |
| `s06Coin` | [1,2, 1,45, 1,7] → [3,25, 1,35, −2,3], 40° | le coin d'Elmer, pancarte |
| `s07` | [−1,4, 1,6, 1,9] → [2,6, 1,35, −1,8], 46° | la file de curieux devant le cercueil |
| `s07Bouche` | [2,55, 1,68, −1,25] → [3,25, 1,62, −2,25], 30° | gros plan bouche (non regardé : à recaler sur le vrai Elmer) |
| `s08` | façade + [−0,5, 2, 16,5] → + [2,6, 1,5, 3,5], 50° | façade, croque-mort sur le seuil, charrette et mule |
| `s08Depart` | façade + [6, 1,6, 16] → + [8, 1,4, 5], 48° | la charrette file vers l'est (non regardé) |

## Limites connues
- Pas de séquence rendue : poussière, vapeur, corbeaux, balancier et roues regardés sur images fixes seulement.
- Prairie assez nue loin de la voie ; sol en sable doré du kit (`B.sableDesert` teinté), pas d'herbe verte. Les herbes ne bougent pas au vent.
- `s04Large` : train lointain (ouverture seulement) ; les faces sud ne prennent le soleil qu'en rasant (soleil à l'OSO).
- Boutique : pas de rai de lumière volumique (essai retiré : arêtes dures) ; pas de mur sud ni de porte : garder les caméras à z < 4,5, tournées vers le nord ou l'est.
- Pancartes (boutique, façade) VIERGES : le texte est à l'habillage.
- Cercueil `penche` : `piedsDebout` / `piedsElmer` ignorent l'inclinaison (5° dans le coin : ≈ 0,1 de décalage en haut).
- `FILTRE_SEPIA` s'applique à tout ce qui est dans le conteneur (Mondo compris) : le poser sur le seul conteneur du Stage.
- Mondo non essayé sous ces looks.
