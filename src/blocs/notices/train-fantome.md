# Notice « train-fantome » : train fantôme de 1976 et cinéma (vidéo 7, McCurdy)

Deux décors de nuit lisibles (néons, projecteurs, écran). Vérifiés avec des pavés bouche-trous (Elmer orange 1,9, technicien bleu, têtes grises), pas avec les vrais personnages. Banc d'essai : `McCurdyTestTrainFantome` (`src/blocs/mccurdy/tests/TestTrainFantome.tsx`, S01 0-89, S02 90-164, S03 165-224, S13 225-299). Planche : `out/blocs/mccurdy/trainfantome/planche.png`.

## Emploi
```tsx
import { TrainFantome, LOOK_TRAIN, REPERES_TRAIN as RT, Cinema, LOOK_CINEMA, REPERES_CINEMA as RC, coinsEcran } from '../decors/index';
<Stage width={1080} height={1920} cam={mixCam(RT.cameras.s01, RT.cameras.s01Fin, u)} look={LOOK_TRAIN} frame={f}>
  <TrainFantome f={f} projecteurs={1} angleCorde={a} />
  {/* Elmer suspendu : <Joint at={RT.potence.attache} rot={[a, 0, 0]}> … pieds à attache.y − 2,31 </Joint> */}
</Stage>
<Stage … cam={RC.cameras.s13} look={LOOK_CINEMA} frame={f}><Cinema f={f} lueur={1} /></Stage>
// affiche 2D : const e = coinsEcran(cam, 1080, 1920) → e.centre, e.largeur, e.hauteur, e.coins (hg, hd, bd, bg)
```

## API
- `TrainFantome { f?, projecteurs? 0…1 = 1, corde? = true, angleCorde? (degrés, rotation X autour de l'attache) = 0, wagonnetZ? = 2.6 (null = absent), fumee? 0…1 = 1 }`. Voie le long de Z en x = 0 (rails à ±0,45), salle x −4,55…6,55, z −9,95…9,5, hauteur 4,4. Néons verts et violets (portiques en z = 5,6 / 0,6 / −6,3, zigzags muraux, contour magenta de la tête de mort du fond), un néon qui grésille, 7 chauves-souris qui battent des ailes, toiles d'araignée, squelettes de carton, fantôme sur perche, lune de carton, tombes, deuxième wagonnet au fond (z = −7,6), fumée basse en 5 voiles qui dérivent, caméra de télé 1970 (voyant rouge qui clignote), 2 projecteurs à faisceau visible + spots (un avec ombres), câbles.
- `Wagonnet { at, lacet? = 0 (regarde +Z), f, caisse?, tete? }` : wagonnet à tête de monstre (mâchoire qui bâille, yeux jaunes lumineux).
- `POTENCE` = `{ poutreY 2.9, poteaux [0.95, 3.65], z −3.2, attache [2.3, 2.81, −3.2], piedsElmer [2.3, 0.5, −3.2] }`.
- `Cinema { f?, lueur? 0…1 = 1, couleurEcran? = '#c9d4f4', faisceau? = true }` : 7 rangs × 10 fauteuils rouges en gradins (marche 0,17, pas 1,0), allée entre les places 4 et 5, écran 5,6 × 3,2 centré en [0, 2.85, −7.45], rideaux rouges, lambrequin, veilleuses, panneau de sortie vert, faisceau depuis la cabine, spot froid de l'écran vers la salle (scintille avec le film).
- `coinsEcran(cam, W = 1080, H = 1920)` → `{ coins: [x, y][4], centre, gauche, haut, largeur, hauteur }` en pixels.
- Effets réutilisables (`decors/trainfantome/effets.tsx`) : `Tube { a, b, e?, materiel }`, `Polyligne { points, e?, materiel }`, `matiereNeon(couleur, force)`, `Faisceau { de, vers, r0?, r1?, couleur?, force?, f? }` (cône additif poussiéreux), `Fumee { nappes, f, force? }`.

## Repères
- `REPERES_TRAIN` : `potence` (= POTENCE), `elmer { pieds, lacet 0 }`, `technicien { at [1.45, 0, −2.85], lacet 90 }` (à la droite d'Elmer, côté −X, son poignet droit vers x ≈ 1,9), `cameraTournage`, `projecteurs` (têtes), `cibleProjecteurs` [2.3, 1.55, −3.2], `wagonnet`.
- Caméras : `s01` [0.35, 1.55, 8.4] → [1.25, 1.55, −3.2] 52° puis `s01Fin` [0.75, 1.62, 6.7] → [1.75, 1.5, −3.2] 46° (travelling avant ; wagonnet en bas à gauche, potence éclairée au centre-droit) ; `s02` [0.55, 1.6, 0.95] → [1.95, 1.45, −3.0] 44° ; `s03` (bras) [0.85, 1.5, −1.0] → [1.85, 1.3, −2.85] 40°, bokeh ; `s03Visage` → `s03VisageFin` (zoom lent vers le visage, y ≈ 2,15).
- `REPERES_CINEMA` : `repereEcran { centre, largeur, hauteur, normale, coins }`, `fauteuils[]` `{ rang, place, assise, pied, lacet 180 }` (rang 0 = près de l'écran), caméras `s13` [0.35, 3.2, 7.2] → [0, 2.4, −7.5] 46° et `s13Fin` [0.25, 2.85, 4.6] → [0, 2.55, −7.5] 46° (écran entre y ≈ 600 et 1000 px).

## Limites connues
- Les murs latéraux et leurs squelettes sont presque hors champ en vertical : le décor « vu » est la voie, les portiques, la potence, les cartons plantés près de la voie et le fond.
- En fin de `s01Fin` le wagonnet est coupé par le bord gauche (voulu : on le dépasse) ; la tête du monstre frôle le haut de la bande des sous-titres en début de S01.
- Cinéma : le tiers haut est occupé par le faisceau gris-bleu de la cabine et le plafond ; l'écran nu est blanc bleuté (prévu pour être couvert par l'affiche 2D). Les visages ne sont éclairés que de face (vus de dos depuis `s13`).
- Le bras et le visage de S03 n'ont été cadrés qu'avec des pavés : reprendre la cible si le vrai bras est ailleurs.
