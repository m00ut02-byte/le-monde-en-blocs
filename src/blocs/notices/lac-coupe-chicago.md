# Notice « lac » : Chicago 1860 au ras du lac (S02) et la coupe de la rue en maquette (S05) — vidéo 8

`npx tsc --noEmit -p .` passe. Banc : `ChicagoTestLac` (`src/blocs/chicago/tests/TestLac.tsx`, 300 images : 0-107 grue de S02, 108-299 coupe de S05 ; calques de contrôle : bande des sous-titres, repères projetés, place de Mondo ; `--props='{"vue":"s02"|"s05","u","pose","remblai","levee","cam":{…},"regle":{…},"nu":true}'`). Images fixes groupées : `node out/blocs/chicago/lac/stills.mjs <dossier> <liste.json>`. Planche : `out/blocs/chicago/lac/planche.png`.

## Fichiers
- `src/blocs/chicago/decors/VueLac.tsx` : `VueLac`, `LOOK_LAC`, `REPERES_LAC`, type `PropsVueLac`
- `src/blocs/chicago/decors/CoupeRue.tsx` : `CoupeRue`, `LOOK_STUDIO_COUPE`, `REPERES_COUPE`, `hausseImmeubles`, `dessusRemblai`, type `PropsCoupeRue`
- `src/blocs/chicago/decors/lac/ville.ts` (sol en blocs, bâtiments, brume), `lac/vivant.tsx` (`Voilier`, `Roseaux`, `DrapeauHotel`), `lac/coupe.ts` (géométries de la coupe, `COTES`)
- Tout est importable par `src/blocs/chicago/decors/index`.

## VueLac (S02)
```tsx
const cam = REPERES_LAC.cameras.s02(u);   // u 0 → 1 sur le plan (grue lente, 3,6 s)
<Stage width={1080} height={1920} cam={cam} look={LOOK_LAC} frame={f} {...REPERES_LAC.ombresS02}>
  <VueLac f={f} />
</Stage>
```
Props : `f` (image GLOBALE : eau, goélette, roseaux, fumées, mouettes, brume), `brume` 0…1,5 (défaut 1), `voilier`, `mouettes`, `fumees`, `roseaux`, `nuages` (booléens, défaut true).
Monde : rues à y = 0, eau du kit à −0,125 ; rive vers z ≈ 0 (`REPERES_LAC.vue.rive(x)`), lac au sud (+Z), caméra sur l'eau au sud-est qui regarde vers l'ouest-nord-ouest : la rive fait une diagonale du bas à droite vers le haut à gauche. Hôtel (6 étages de brique, drapeau) x −26…−12, façade z = −24 ; rivière x −6…2 avec la goélette à son embouchure ; rue en travers x 14…21 qui entre dans l'eau (ornières noyées) ; ponton x 34…36,6 (planches à 0,45) ; frange de marais, roseaux qui ondulent, flaques dans les rues, voiles de brume tournés vers la caméra.
`REPERES_LAC` : `vue` (`yRue`, `yEau`, `rive`, `riviere`, `rueTravers`, `hotel` {x0, x1, zf, prof, sommet, drapeau}, `rueDansLEau` [17,5 ; 0 ; 1,5], `voilier`, `ponton`), `cameras` (`s02Debut`, `s02Fin`, `s02(u)`, `s05`, `s05Serre`), `mondoS02` (`ecran` {x 290, y 1030, largeur 230}, `bord: 'bas'`, `regard` = rueDansLEau), `mondoS05`, `ombresS02`, `ombresS05`, `coupe` (= `REPERES_COUPE`).

## CoupeRue (S05)
```tsx
<Stage width={1080} height={1920} cam={REPERES_COUPE.cameras.s05} look={LOOK_STUDIO_COUPE} frame={f} {...REPERES_COUPE.ombres}>
  <CoupeRue f={f} pose={p} remblai={r} levee={l} />
</Stage>
```
Props : `pose` 0…1 (défaut 1 : la conduite Ø 1,2 descend au bout de deux cordes, se pose et se tasse, poussière ; posée dès 0,82), `remblai` 0…1 (6 tranches : 5 de terre ocre puis la chaussée pavée gris-bleu à 1,8 et les trottoirs à 2,05, chaque tranche monte de son lit avec un petit rebond), `levee` 0…1 (les deux immeubles montent de 1,8 en 6 crans amortis ; dessous, 8 vérins par immeuble sur cales en croix, barre qui tourne), `f`, `studio` (socle, table, fond).
Cotes (`COTES`) : coupe sur z = 0, profondeur 9 vers −Z ; ancienne chaussée y = 0 (x ±2,25), anciens trottoirs 2,25…3 (dessus 0,25), façades sur x = ±3, immeubles de 4 étages (plancher du rez à 0,55, étage 3,2), portes ouvertes (bleue à gauche, verte à droite) face à la coupe, strates (boue, tourbe et racines, limon à poches d'eau, argile, pieux sous les fondations) jusqu'à y = −6, socle et table dessous.
`REPERES_COUPE` : `etiquettes` (`egout` [0 ; 0,6 ; 0,06], `egoutBord`, `ancienneRue` [−1,5 ; 0 ; 0,06], `nouvelleRue` [1,5 ; 1,8 ; 0,06]), `porte(cote, levee)`, `seuil(levee)`, `hausseImmeubles(levee)`, `dessusRemblai(remblai)`, `yAncienneRue`, `yNouvelleRue`, `mondo` (`ecran` {x 820, y 520, largeur 200}, `pointe`), `cameras` (`s05` [0,5 ; 2,6 ; 27,5] → [0 ; 0,45 ; 0], 40°, flou 1,2 ; `s05Serre` [0,4 ; 1,9 ; 21] → [0 ; 0,8 ; 0]), `ombres`.

## Limites connues
- S02 : la goélette est petite et en partie cachée par les roseaux ; ses voiles sont des plaques. Les maisons lointaines et les silhouettes hors grille sont de simples pavés pris dans la brume. Les fumées sont des cubes (Londres) : en garder peu. Mondo n'a pas été essayé dans le décor (place seulement).
- S05 : la conduite fait ≈ 115 px de diamètre en `s05` (étiquette nécessaire) ; les étages du haut et les toits sont hors cadre ; le haut entre les immeubles est un fond clair vide, réservé aux étiquettes, à la flèche et à Mondo. Les portes sont DANS les pièces (ouvertes face à la coupe), pas sur la façade.
- Brume basse : `VueLac` règle les uniformes partagés `BRUME_BASSE` de Londres à chaque rendu (sans effet sur une autre vidéo rendue à part).
