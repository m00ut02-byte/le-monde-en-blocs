# Brique « échelle » (vidéo 12, termites) — `src/blocs/termites/decors/Echelle.tsx`

Fichiers : `decors/Echelle.tsx` (point d'entrée, `REPERES_ECHELLE`), `decors/echelle/Orbite.tsx` (VueOrbite), `echelle/Champ.tsx` (ChampPyramides, FluxTerre), `echelle/sol.ts` (sol aux buttes par shader + grille partagée), `echelle/buttes.ts` (buttes et arbustes 3D sur la même grille), `echelle/contours.ts` (tracé de la Grande-Bretagne). Banc : `TermitesTestEchelle` (`tests/TestEchelle.tsx`, 300 images : 0-89 S02 début, 90-209 S08, 210-299 S09 ; props `{ altitude, contour }` = image fixe de VueOrbite). Aucune brique existante modifiée (globe de `geo/` et `Pyramide` utilisés tels quels).

## VueOrbite (S02 début, S09) — à poser seule dans un `<Stage>`
```tsx
import { VueOrbite, camOrbite, lookOrbite, ombresOrbite, REPERES_ECHELLE as RE } from '../decors/index';
const alt = 60 * Math.pow(RE.altitudes.s09Fin / 60, E.inOut(u));      // dézoom : TOUJOURS interpoler en log
<Stage width={1080} height={1920} cam={camOrbite(alt)} look={lookOrbite(alt)} {...ombresOrbite(alt)}>
  <VueOrbite f={f} altitude={alt} contour={c} />
</Stage>
```
- `altitude` (m) 20 → 20 000 000. La scène est remise à l'échelle à chaque image (caméra toujours à `H0` = 100 unités du sol) : on ne mélange PAS VueOrbite avec d'autres objets du monde (ses unités changent à chaque image).
- `contour` 0…1 : la Grande-Bretagne se pose du nord au sud (blocs blancs qui tombent, s'écrasent, rebondissent), centrée sur la zone, même échelle (cases de 16 km). Lisible de 1 000 à 8 000 km.
- `tour` (degrés) : la Terre a tourné ; S02 : `RE.s02Tour` (−70) → 0 pendant la descente (le Brésil arrive). `tache` (force du roux, défaut auto), `nuages` (défaut auto, ≥ 6 000 km).
- `camOrbite(alt, { inclinaison?, cap?, fov? = 45, decale? })` : regarde le centre de la zone vers le nord ; inclinaison auto (24° à 50 m, verticale de 30 à 5 000 km, globe entier vers 15 000 km). `lookOrbite(alt)` : jour → espace (étoiles) entre 25 et 450 km. `ombresOrbite(alt)` : ombres des buttes 3D, coupées au-dessus de 200 km (sinon le globe se strie).
- Paliers : < 2,4 km buttes et arbustes 3D (blocs de 0,25 m près, 0,75 m plus loin) sur le shader ; 2 à 20 km grain de buttes (motif exact) ; 20 à 400 km semis de points stylisé dans la zone ; 0,4 à 3 Mm tache roux franc, terre olive, mer bleue (masque du planisphère de `geo/`, côte en marches de 156 km) ; > 6,5 Mm globe en blocs de `geo/` qui prend le relais (fondu jusqu'à 13 Mm).
- Constantes : `ZONE_LAT` −8,6, `ZONE_LON` −40,2, `ZONE_KM2`, `H0`, `SOLEIL_ECHELLE`, `LOOK_ORBITE_SOL`, `LOOK_ORBITE_ESPACE`, `inclinaisonOrbite`, `echelleOrbite`, `GB_TRACE`, `GB_CENTRE`.
- Altitudes conseillées `RE.altitudes` : `s02Debut` 20 000 km, `s02Fin` 150 m, `s09Debut` 60 m, `s09Contour` 1 800 km, `s09Fin` 3 500 km, `s09FinEspace` 12 000 km (Terre ronde, limbe, étoiles, tache + Grande-Bretagne).
- Retouche (v2) : le sol est ENROULÉ exactement sur la sphère (il couvre toute la Terre, couleurs des biomes et dégradé des océans du planisphère de `geo/`) ; de 1 300 km à 12 500 km on voit une Terre lisse avec limbe bleu (`Atmosphere` de `geo/`) ; au-dessus, le globe en blocs prend le relais (fondu 13-18 Mm). Nuages à 0 par défaut. Palier 20-400 km : ombres du semis, nuances de terre, taches de caatinga, une rivière (9 km à l'est du centre) et une piste de latérite. S08 : `SOLEIL_CHAMP` (soleil de côté, 24°), brume dorée.

## ChampPyramides + FluxTerre (S08) — échelle 1 unité = 10 m (`ECHELLE_CHAMP` = 0,1)
```tsx
<Stage cam={cam} look={LOOK_CHAMP} {...ombresChamp(cam)}>
  <ChampPyramides f={f} nombre={nombreVagues(u)} construction={c} buttes={1 - 0.85 * t} />
  <FluxTerre t={t} construction={c} />
</Stage>
```
- `ChampPyramides` : `nombre` 0 → 4 000 (fractionnaire ; avec `nombreVagues(u)`, u 0 → 1, chaque pose dure ≈ 10 images quel que soit le rang), `construction` 0…1 (la pyramide héros, brique `Pyramide` à l'origine, monte assise par assise ; défaut 1), `buttes` 1 → 0 (les buttes se dégonflent : la terre est partie), `heros` (défaut true), `sol` (défaut true). Pyramides : base `PYR_BASE` 23, hauteur `PYR_HAUT` 14,6, rangées de 50 × 80 au pas `PAS_PYR` 32, du héros vers −z ; ordre d'apparition par distance au héros (`placesPyramides()`). Chute de 16, écrasement, rebond amorti, poussière pour les 260 premières. 140 premières détaillées (mosaïque de blocs), les autres simplifiées.
- `FluxTerre` : `t` 0…1 (départs de 0 à 0,78, tout est posé à 1), `construction` (défaut t : les blocs visent la terrasse en cours, `terrasseHeros(c)`), `vol` (durée d'un vol, défaut 0,22). 26 rubans × 130 blocs roux, d'une couronne de buttes à 350-900 m du héros (pas côté caméra).
- `REPERES_ECHELLE.cameras` : `s08Debut` (plaine, héros au fond), `s08Flux`, `s08Recul`, `s08Fin` (rangées jusqu'à l'horizon). Banc : 0 → Debut, 30 → Flux, 56 → Flux, 84 → Recul, 119 → Fin.

## Limites connues
- Entre 20 et 400 km d'altitude l'image est un semis de points roux sur beige, plutôt calme : passer vite (le dézoom en log s'en charge) ; le passage au roux franc (≈ 0,5-1 Mm) est rapide.
- La Terre lisse (1,3-12,5 Mm) a des côtes en marches de 156 km (cases du planisphère) et pas de relief.
- Héros (`Pyramide`, teinte « #ebdcbc », valeur entre un essai trop clair et un trop sombre, non revue en image).
- Rubans de FluxTerre : jets réguliers, pas de vent ni de traînée de poussière.
- `Plaine` (agent paysage) non raccordée : VueOrbite a ses propres buttes ; couper vers `Plaine` sous 200 m (même grille de 20 m mais pas le même tirage).
- Le rendu en ligne de commande a une fois servi un empaquetage périmé (cache webpack corrompu, avertissements « PackFileCacheStrategy ») : si une image ne change pas après une correction, refaire un rendu.
