# Plaine aux buttes de termites, butte détaillée, caatinga (vidéo 12)

Fichiers : `src/blocs/termites/decors/Paysage.tsx` + `decors/paysage/` (`commun.ts` grille et GLSL, `looks.ts`, `geometries.ts`, `materiaux.ts`, `reperes.ts`). Import : `src/blocs/termites/decors/index`. Banc d'essai : `TermitesTestPaysage` (`termites/tests/TestPaysage.tsx`), images `out/blocs/termites/paysage/` (`stills.mjs`, `planche.png`).

Échelle PAYSAGE : 1 u = 1 m, sol à y = 0. Buttes de 2,5 m × 9 m sur une grille hexagonale de 20 m (désordre déterministe ±2,6 m, taille ±12 %), jusqu'à 2 800 m. La butte du nœud (0, 0) est à l'origine, sans désordre : c'est « la butte du premier plan ». Rien n'est remaillé à l'image : hauteurs des colonnes, coupe, couches, défrichage, densité, vent et brume sont dans les shaders.

## API
```tsx
<Stage look={lookPaysage('dore')} cam={…} shadowSize={CAMERAS_PAYSAGE.S03.ombreTaille}>
  <Plaine f={f} look="dore" densite={0.4} sauf={[REPERES_PAYSAGE.buttePremierPlan]} degager={REPERES_PAYSAGE.degager} />
  <Butte f={f} look="dore" croissance={1} ecorche={0} couches={0} />
</Stage>
```
- `Plaine` : `f`, `look` ('dore' | 'jour' | 'crepuscule' | 'coucher', défaut 'dore'), `ombresAccelerees?` (0…1, 4 journées), `densite` (caatinga 0…1, défaut 0,5), `defriche` (0…1 : bandes de 34 m le long de X dont le front avance vers +X entre x = −260 et +260, décalées d'une bande à l'autre ; haies de 6 m gardées ; les arbustes basculent et se replient en souche, le sol devient terre nue à sillons), `brume` (frémissement au loin, défaut 1), `vent` (défaut 0,3), `centre` (centre des niveaux de détail, défaut origine : le mettre près de ce que regarde la caméra), `sauf` (≤ 4 buttes remplacées par une `<Butte>` ; clairière sans arbuste de R + 6,5 m autour), `degager` ([x, z, rayon][] sans arbuste, herbes réduites), `rayon` (2 800), `touffes` (herbes et cailloux à 46 m du centre).
- `Butte` : `f`, `position` (défaut origine), `quart` (0…3, oriente la coupe), `croissance` 0…1 (monte de 0 à 2,5 m en s'élargissant, grains qui roulent sur les flancs), `ecorche` 0…1 (le quart local +X +Z s'enlève colonne par colonne du bord vers le cœur : deux faces de coupe planes x = 0 et z = 0, terre pleine tassée litée, aucune salle, fond sombre), `couches` 0…1 (5 strates en dômes emboîtés, brun foncé au cœur → beige au sommet, liserés clairs), `look`, `ombresAccelerees`, `grains` (défaut : pendant la croissance), `touffes`.
- `Caatinga` (bosquet de premier plan, branches à épines claires) : `f`, `position`, `rayon` (5), `nombre` (7 arbustes), `cactus` (2 mandacarus), `vent` (0,4), `graine`, `look`, `ombresAccelerees`, `defriche`.
- `Poussiere` : `f`, `centre`, `rayon` (10), `hauteur` (4), `nombre` (320), `couleur`, `taille` : poussière dorée en suspension à poser entre caméra et sujet.
- Looks : `LOOK_DORE` (soleil 11° à l'ouest-sud-ouest), `LOOK_JOUR` (42°), `LOOK_CREPUSCULE` (2,5°, bleu-violet), `LOOK_COUCHER` (5°, orange), `LOOKS_PAYSAGE`, `lookPaysage(nom, ombresAccelerees?)` (À PASSER AU STAGE avec le même u que la Plaine/Butte : leurs ombres analytiques suivent ce soleil), `lookAccelere(u, base)`.
- `REPERES_PAYSAGE` : `buttePremierPlan`, `sommet`, `buttesProches` (centres à moins de 45 m), `mesure` {bas, haut, gauche, droite} (lignes 2,5 M et 9 M), `chercheur` {at, yaw} (S03/S11), `arrivee` (S11), `bosquet` (S02), `degager`, `cameras` (= `CAMERAS_PAYSAGE`).
- `CAMERAS_PAYSAGE` : `S01`, `S02fin`, `S03`, `S04`, `S10`, `S11`, `S13`, chacune `{ debut, fin, ombreTaille }` (fov vertical, 9:16) ; `mixCam(debut, fin, t)`. S11 : passer `centre={[12, 0, -25]}`.

## Comment c'est fait
- Butte en colonnes (0,25 m de près, 0,5 m à 130-450 m, 1 m à 450-1 100 m, trois pavés au-delà), hauteur calculée dans le shader (méthode de `poissonglobe/decors/fond/sable.ts`) ; un mur « à l'envers » est aplati dans le shader (sinon il double le vrai mur, se voit de dos et prend la lumière à contresens : à corriger aussi si l'on réutilise `sable.ts` pour des hauteurs qui se croisent).
- Ombres des buttes ANALYTIQUES (grille rejouée en GLSL) sur le sol, les buttes et les plantes, jusqu'à l'horizon, teintées violet (`OMBRE_TEINTE`) ; les buttes instanciées ne portent pas d'ombre de carte. La butte détaillée porte une vraie ombre (d'où `sauf`).
- Caatinga : 4 arbustes + 2 cactus générés (fins à 110 m du centre, grossiers jusqu'à 380 m), au-delà couronnes grises dessinées sur le sol aux places exactes des arbustes.

## Limites connues
- Le relief du sol est plat (couleur seulement) : le tiers bas se remplit avec les herbes, la `Caatinga` ou une caméra basse.
- `LOOK_COUCHER` : les faces des buttes tournées vers la caméra restent rousses assez claires, pas de vraie silhouette noire.
- Le banc d'essai n'a montré le chercheur qu'avec la tenue `explorateur` (la tenue `chercheurTerrain` de l'agent persos n'existait pas encore).
- Les buttes instanciées ne font pas d'ombre sur un personnage ; les arbustes ne poussent pas sur les buttes.
