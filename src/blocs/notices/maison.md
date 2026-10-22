# Notice « maison » : la maison de briques sur son terrain en coupe (vidéo 14)

`npx tsc --noEmit -p .` passe. Banc : `MaisonTestMaison` (`src/blocs/maison/tests/TestMaison.tsx`, 300 images : les états clés dans l'ordre de la vidéo, chacun avec sa caméra ; `ETAPES_TEST`, `etatTest(f)`). Images fixes groupées : `node out/blocs/maison/maison/stills.mjs <dossier> <liste.json>`. Planche : `out/blocs/maison/maison/planche.png`.

Fichiers : `src/blocs/maison/decors/Maison.tsx` (tout s'importe de `…/decors/index`) ; `decors/maison/cotes.ts` (COTES, `pose`, `ressort`, `cadrePan`), `paves.ts`, `matieres.ts` (textures pixel, shader des briques), `terrain.tsx`, `batisse.tsx`, `eau.tsx`, `vues.ts`.

## Emploi
```tsx
import { MaisonTerrain, LOOKS_MAISON, REPERES_MAISON as RM, ETATS_MAISON } from '../decors/index';
<Stage width={1080} height={1920} cam={RM.cameras.coupe} look={LOOKS_MAISON.pluie} frame={f} shadowSize={RM.ombres.coupe}>
  <MaisonTerrain f={f} look="pluie" {...ETATS_MAISON.S05} toit="plat" poseToit={p} pluie={1} flaqueToit={q} coupe={c} />
</Stage>
```
`look` de `MaisonTerrain` (ciel en blocs, lumière intérieure) et `look` du Stage (`LOOKS_MAISON[...]`) se choisissent ensemble. `ETATS_MAISON.Sxx` = état à la FIN du plan xx : partir de celui du plan précédent et n'animer que ce qui change.

## Props (toutes 0…1 sauf indiqué ; défauts : `murs` 1, `poseToit` 1, le reste 0, `toit` 'aucun', `look` 'printemps')
`f` (image globale) · `murs` (13 assises tombent avec écrasement et poussière, dernière posée à 0,92 ; fenêtres posées à 0,81) · `gel` (couche de givre bleu pâle de 0 à −0,8 sur la face x = 4, lentilles d'eau → glace qui gonflent, grosse lentille sous le coin avant-droit, flèches bleues) · `soulevement` (bascule sur la diagonale : le coin (4 ; 3) monte de 0,5, exagéré ; fente de jour sous le pignon) · `fissure` (zigzag noir sur le pignon droit) · `tranchee` (vraie tranchée percée dans la face x = 4 sous le pignon, z ±3,1 : parois brunes, fond éclairé qui descend à −1 ; anneau de terre remuée autour des murs, mottes qui volent) · `fondations` (béton de −1 à 0,2 entre 0 et 0,7, éclaboussures ; de 0,62 à 1 la maison remonte de 0,2 et se redresse avec rebond ; annule `soulevement` et `fissure`) · `limiteGel` (pointillés bleus lumineux à y = −0,8, tracés depuis le coin (4 ; 9) sur la face x = 4 puis z = 9) · `humidite` (front ondulé et net, brique par brique, vers y = 0,15 + 1,05 × h, fin liseré sombre) · `moisissure` (taches vert-noir duveteuses au pied, denses en bas) · `bande` (glisse depuis l'avant-droit, finie à 0,8) · `sechage` (le front redescend ; efface humidité et moisissure) · `toit` 'aucun' | 'plat' | 'pente' · `poseToit` (chute du toit plat + plafond, impact à 0,45) · `pente` (le plat se plie en deux pans de 40°, claquement, pignons qui montent) · `tuiles` (19 rangs du bas vers le faîte jusqu'à 0,96, puis faîtières) · `flaqueToit` · `pluie` (traits + couronnes d'éclaboussures ; mouille herbe, tuiles, toit plat) · `rideau` (nappe d'eau continue et translucide qui tombe du bord avant du toit, éclaboussures en bas) · `piedMouille` (flaque boueuse plate et luisante devant la façade, tache d'eau douce dans la terre de la face x = 4) · `gouttiere` (gouttière 0-0,4, descente 0,28-0,6, tuyau enterré 0,5-0,88, sortie et rigole 0,8-1) · `ecoulement` (filet lumineux gouttière → descente → tuyau dans la coupe → rigole, gerbe à la sortie) · `neige` (couche au sol, chapeaux sur les murs sans toit, plaques sur les tuiles) · `fonteToit` · `isolant` (135 blocs de laine jaune tombent dans le grenier) · `coupe` (le pignon droit et tout ce qui est à x > 3,7 se soulève et s'envole ; intérieur vide éclairé : cloison z = 0 avec porte en x 0,2…1,0, parquet devant, carrelage derrière, plafond plâtre, plancher du grenier) · `porte` · `volets` (4 volets claquent l'un après l'autre) · `paillasson` · `lumiereFenetres` (vitres orange + lampes intérieures).

Poses : impact vers 45 % de la valeur, rebond et poussière jusqu'à 1. Animer chaque pièce de 0 à 1 en 15 à 30 images ; une valeur figée en cours de route fige aussi la poussière.

## Repères (`REPERES_MAISON`)
- `cameras` : `vueA` (3/4 avant-droite), `recul` (S15 fin), `coupe` (face x = +4, maison ouverte), `coupeSol` (resserré sur le sol sous le pignon : glace, tranchée, béton au-dessus des sous-titres), `basPignon`, `bordToit`, `gouttiere`, `porte` ; `orbiteMaison(cible, azimut, élévation, distance, fov)` pour en dériver.
- `ombres` : `shadowSize` conseillé par caméra.
- `points` : `coinSouleve`, `fuite` [2,6 ; 2,8 ; 0,9], `seau`, `poele`, `fenetreCuisine`, `bouchesVMC.cuisine/sdb`, `caissonVMC`, `paillasson`, `porte`, `descente`, `sortieTuyau`, `limiteGel`, `faite` ; `mondo.s15` (sur le paillasson).
- `limiteGelEcran(cam, 1080, 1920)` → `{ debut, fin, points }` en pixels (debut = bout visible côté avant, à gauche en vue coupe).
- `COTES_MAISON` : toutes les cotes ; `LUM_INTERIEURE_MAISON`.

## Limites connues
- La face coupée est un plan peint : tranchée, béton, glace, tuyau et terre mouillée y sont des incrustations à quelques millimètres devant (ne pas filmer en rasant).
- Le bas de la coupe descend jusqu'à −6,5 (roche) pour remplir le bas du cadre ; dessous, le fond pâle du ciel.
- La bascule de `soulevement` enfonce le coin arrière-gauche de 0,5 dans le sol (invisible depuis les caméras fournies).
- L'intérieur reste vide : le mobilier vient de la brique intérieur. Lampes toujours montées (intensité 0 quand fermé).
- Pluie centrée sur la maison (x −9…5,5, z −6…8,5) ; de très près, quelques traits restent épais.
- Lampes intérieures douces (l'agent intérieur pose les siennes) ; enduit crème chaud, carrelage gris clair.
