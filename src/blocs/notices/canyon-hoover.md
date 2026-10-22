# Notice « canyon » : le Black Canyon et le barrage d'ensemble (vidéo 10)

`npx tsc --noEmit -p .` passe. Banc : `HooverTestCanyon` (`src/blocs/hoover/tests/TestCanyon.tsx`, 300 images : S01, S02, S03, S05, S07, S08, S12, S14 ; `--props='{"etat":"S04"|"S16"|…,"u":0.5}'` ou `"cam":{…}`). Images fixes groupées : `node out/blocs/hoover/canyon/stills.mjs <dossier> <liste.json>` (voir `v2.json`). Planche : `out/blocs/hoover/canyon/planche.png`.

## Fichiers
- `src/blocs/hoover/decors/Canyon.tsx` : `Canyon`, `LOOK_CANYON_CHALEUR`, `LOOK_CANYON_COUCHANT`, `REPERES_CANYON`, type `PropsCanyon` (réexporte `BarrageEnsemble`, `Benne`)
- `src/blocs/hoover/decors/BarrageEnsemble.tsx` : `BarrageEnsemble`, type `PropsBarrage`
- `decors/canyon/terrain.ts` (relief, cotes `CANYON`, `CABLE`, `BOUCHES`, `SORTIES`, `BATARDEAU`, `hauteurCanyon`, `faceFalaise`, `bordRampe`, `yCable`), `canyon/barrage.ts` (cotes `BARRAGE`, `zAmont`, `zAval`, `epaisseur`, `hauteurFinie`, `hauteurColonne`, shaders), `canyon/eau.tsx` (fleuve, écume, lac), `canyon/Benne.tsx` (`Benne`, `BENNE`, `yBenne`, `crochetBenne`)
- Tout s'importe aussi par `src/blocs/hoover/decors/index`.

## Emploi
```tsx
import { Canyon, Benne, REPERES_CANYON as RC } from '../decors/index';
const cam = RC.cameras.s01;
<Stage width={1080} height={1920} cam={cam} look={RC.look('couchant', cam)} frame={f} {...RC.ombres(cam)}>
  <Canyon f={f} lac={1} barrage={{ lisse: 1, reflet: r }} />
</Stage>
// S05 : <Canyon f={f} assechement={1} /> + <Benne f={f} descente={d} vidage={v} />
```
Monde (contrat) : 1 u = 1 m, fleuve vers +Z, lit à y = 0, eau à 5, rebords à 250 (plateau 250-280). Axe du fleuve droit (x = 0) de z = −200 à 380.

| `Canyon` | défaut | rôle |
|---|---|---|
| `f` | 0 | image GLOBALE (écume, tourbillons, braises, étincelles) |
| `assechement` 0…1 | 0 | batardeau qui monte (0 → 0,4, z −104…−86), tourbillons aspirés par les 4 bouches, le tronçon du chantier (z −100 → 336) baisse de 0,35 à 0,85 puis flaques ; amont et aval restent en eau (bouillons aux sorties z ≈ 320-350) |
| `lac` 0…1 | 0 | lac en amont, y = 5 → 205 (`RC.niveauLac`), découpé sur l'arc amont ; le fleuve amont et l'écume en amont du pied du barrage disparaissent |
| `barrage` | false | props de `BarrageEnsemble` (ou false) |
| `cable`, `chantier`, `ecume`, `tunnels` | true | câble porteur (2 câbles, z = 60 et 69, tours x = ±205, y 284 → flèche 26), cabanes/tas/treuils sur les rebords, écume, bouches + batardeau |

| `BarrageEnsemble` | défaut | rôle |
|---|---|---|
| `progres` 0…1 | 1 | colonnes de 15 × 15 m en damier, chacune démarre selon son décalage, monte par couches de 1,50 m ; dessus des colonnes qui montent en béton frais gris foncé ; `RC.hauteurColonne(progres, i, j, hF)` donne la même hauteur côté TS |
| `lisse` 0…1 | 0 | joints et reprises s'effacent ; **> 0,5 avec `progres` = 1** : 4 tours de prise dans le lac (dépassent à 236), tourelles et parapets de crête, centrale en U au pied |
| `monolithe` 0…1 | 0 | bloc unique sans joints (forme finie) ; de 1 à 0, chaque colonne redescend à sa hauteur de `progres` en décalé (S08) |
| `chaleur` 0…1 | 0 | le béton roussit et rougeoie (braises qui bougent, plus fort en bas) |
| `fissures` 0…1 | 0 | fissures de Voronoï noires (orange vif si `chaleur`) qui partent du pied au milieu ; au-delà de 0,3, 26 morceaux tombent de la façade |
| `transparence` 0…1 | 0 | verre fumé bleu nuit (alpha 0,5) ; montre les tuyaux (serpentins tous les 6 m dans chaque colonne, coupés au-dessus des colonnes) |
| `tuyauxAllumes` 0…1 | 0 | les tuyaux passent de bleu nuit à bleu glacé par vagues (du bas vers le haut, colonne par colonne), flux qui court |
| `reflet` 0…1 | 0 | bande bleu glacé qui balaie la façade de gauche à droite (s'éteint à 0 et 1) |
| `etincelles` 0…1 | 0 | points or qui scintillent sur le béton |
| `f` | 0 | image (passée par `Canyon`) |

Barrage : crête à 221 sur l'arc `zAmont(x) = −12 + 260 − √(260² − x²)` (le milieu est le plus en amont), épaisseur 14 → 200 m, face aval `zAval(x, y)`, cases de 3 m, colonnes de 15 m (`colonneDe(x, z)`), maillé de x = −195 à 195 (les bouts s'enfoncent dans la roche). Pied aval au milieu z ≈ 188 ; centrale z ≈ 184-246.

`Benne` : cuve tronconique cerclée, anse, moufle et crochet, trappe à deux volets. `descente` 0 (8 m sous le câble, y ≈ 250) → 1 (bas de cuve à y = 3,6), petit rebond à l'arrivée, balancement ; `vidage` 0 → 1 : trappe qui s'ouvre, filet de béton continu, éclaboussures, flaque qui s'étale (r ≈ 5 m). Props `x`, `z` (défaut 0, 60), `yBas`, `ySol`, `f`, `fond` (défaut true : semelle de béton de 18 × 18 m épaisse de 0,5, coffrages de planches, fers en attente).

## `REPERES_CANYON`
- cotes : `canyon`, `barrage`, `cable`, `benne`, `bouches` (4 entrées : x ±60, y 12, z −175/−132 ouest, −168/−126 est ; ouverture de 15 m sur un mur droit à |x| = 60), `sorties`, `batardeau` ; fonctions `hauteurCanyon(x, z)`, `faceFalaise(y, z, côté)`, `yCable(x)`, `zAmont`, `zAval`, `epaisseur`, `hauteurFinie`, `hauteurColonne`, `colonneDe`, `niveauChantier(assechement)`, `niveauLac(lac)`, `yBenne(descente)`, `crochetBenne(descente)`
- `ouvriers` : `s02` (bord de la rampe de la falaise ouest, z = 30, yaw 90 = vers le canyon), `rebordOuest` (au bord du plateau ouest, z = 300), `rebords` (4 places près des tours du câble), `s04` { `acrobates` (3 baudriers à 0,5 m de la paroi, y 140-157, z 192-217), `cretes` (haut de chaque corde, y = 250), `normale` [1, 0, 0], `yaw` −90 (face à la paroi) }
- `cameras` : `s01`/`s01Fin` (carte postale de l'aval au-dessus de la crête, poussée), `s02`, `s03` (plongée sur les 4 bouches), `s04` (oblique le long de la paroi), `s05`/`s05Haut` (au fond, benne), `s07` (face aval de face), `s08` (plus haut, damier), `s12`, `s14` (grand recul au-dessus des rebords, lac), `s16`/`s16Fin` (depuis le fleuve en aval)
- `looks` { `chaleur`, `couchant` }, `look(nom, cam)` (brume recalée sur la distance), `ombres(cam)` → { shadowSize, shadowCenter } (300 centré sur le barrage pour les vues larges)

## Lumières
- `LOOK_CANYON_CHALEUR` : soleil haut (azimut 32°, hauteur 56°), blanc, zénith bleu profond, brume ocre, fleuve brun-rouge. Falaise ouest (face est) au soleil, falaise est à l'ombre.
- `LOOK_CANYON_COUCHANT` : soleil à l'ouest-sud-ouest (−58°, 13°) : falaise est dorée, falaise ouest dans l'ombre, façade aval rasée ; lac et fleuve bleus.

## Limites connues
- Caméras : le canyon ne fait que 110 à 300 m de large ; une caméra basse doit rester dans le vide (|x| < ≈ 55 + 95·((y − 10)/240)^1,15 − 20), sinon elle est dans la roche. Cadre vertical étroit (≈ 29° de large à fov 50) : les deux rebords ne tiennent ensemble qu'au-delà de ≈ 550 m.
- S02 : en vue large l'ouvrier de la rampe fait quelques pixels (« minuscule ») ; pour un ouvrier lisible, un plan rapproché sur `ouvriers.rebordOuest`.
- S04 : paroi à contreforts + corniches, blocs en saillie et fissures (`getReliefS04`, places des acrobates laissées libres) ; préférer l'oblique `s04`.
- Fleuve : eau du kit brun sombre, dégradé selon la profondeur, écume de rive ; traînées d'écume allongées dans le sens du courant (plus serrées le long des rives), remous, traînées aspirées par les bouches. Dernier réglage de l'écume (moins nombreuse, translucide, tan) non revu en image.
- Les tourbillons des bouches sont discrets en plongée ; le batardeau est une bande de roche en travers (z ≈ −95).
- `transparence` : verre fumé à profondeur écrite (on ne voit pas les faces arrière) ; ombres coupées au-delà de 0,5.
- Ciel du couchant un peu mauve quand on regarde haut (S16).
- Derniers petits réglages non revus en image : flaques plus petites, fleuve de `LOOK_CANYON_CHALEUR` un ton plus sombre.
- Coût : ≈ 8 s par image fixe après l'empaquetage.
