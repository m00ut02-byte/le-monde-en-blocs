# Notice « tribunal-1842 » : le tribunal de Philadelphie, le marteau, le tirage au sort (vidéo 11)

S11-S12 de la chaloupe. Monde : 1 unité = 1 m, Y en haut, sol à y = 0. Salle x −5 (mur ouest, fenêtres) … 5 (mur est, jurés), z −7 (estrade du juge) … 7 (porte, derrière le public), plafond à 6. Le juge regarde +Z ; l'accusé et le public regardent −Z. Banc d'essai : `ChaloupeTestTribunal` (`src/blocs/chaloupe/tests/TestTribunal.tsx`, pavés bouche-trous ; 0-59 s11, 60-119 s11Accuse, 120-164 s12Juge, 165-209 s12Marteau, 210-299 tirage). Planche : `out/blocs/chaloupe/tribunal/planche.png`. Images groupées : `node out/blocs/chaloupe/tribunal/stills.mjs <dossier> <images…>`.

## Emploi
```tsx
import { Tribunal, LOOK_TRIBUNAL, OMBRES_TRIBUNAL, REPERES_TRIBUNAL as RT, CAMERAS_TRIBUNAL as CT, MarteauJuge, IMPACT_MARTEAU } from '../decors/index';
import { ChapeauTirage, LOOK_TIRAGE, CAMERA_TIRAGE, CAMERA_TIRAGE_FIN, OMBRES_TIRAGE } from '../objets/index';
<Stage width={1080} height={1920} cam={camKeys(f, [[a, CT.s11], [b, CT.s11Fin]])} look={LOOK_TRIBUNAL} frame={f} {...OMBRES_TRIBUNAL}>
  <Tribunal f={f} marteau={coup} />   {/* + personnages aux repères RT */}
</Stage>
<Stage … cam={CAMERA_TIRAGE} look={LOOK_TIRAGE} frame={f} {...OMBRES_TIRAGE}><ChapeauTirage pioche={u} f={f} /></Stage>
```
`OMBRES_TRIBUNAL` (`shadowSize` 9,5, centre [0, 2, 0]) est obligatoire : sinon la zone d'ombres suit la caméra et les taches de soleil des fenêtres disparaissent.

## API
- `Tribunal { f?, rais? 0…1 = 1, chandelles? 0…1 = 1, poussiere? = true, marteau?: number | null = 0 (coup du marteau posé sur le pupitre ; null = aucun), mainMarteau? = false }`. Une seule géométrie fusionnée (mise en cache) + vitres lumineuses, 4 rais (`Rai`), poussière dorée, 2 lustres (vraies lumières), 2 chandeliers sur le pupitre, 5 appliques.
- `MarteauJuge { coup 0…1, at?, yaw? (0 : manche vers +X), main? = true (main + manche noire de robe), f?, taille? = 1 }`. Levée 0 → 0,4, anticipation, frappe à `IMPACT_MARTEAU` = 0,58 (tête et socle écrasés), rebond amorti, 14 grains de poussière jusqu'à ≈ 0,94. Pivot du geste = coude, local [0,62, 0,12, 0]. `angleMarteau(coup)` → degrés. Caler le son du coup sur `coup = 0,58`.
- `ChapeauTirage { pioche 0…1, f?, studio? = true }` : la main descend (0 → 0,35), pince (0,35 → 0,5 ; le papier n° 0 part avec elle dès 0,42), remonte en tournant le papier vers la caméra (0,5 → 0,92) et se pose. `studio` = table de velours, halo chaud, poussière, 2 lumières. Repère : fond du chapeau à l'origine, bord à y = 0,2.
- Looks : `LOOK_TRIBUNAL` (soleil d'après-midi à l'OSO, 38°, `SOLEIL_TRIBUNAL` ; brume chaude de profondeur), `LOOK_TIRAGE` (noir, douche de lumière, vignette forte).
- Effets réutilisables (`decors/tribunal/effets.tsx`, non réexportés par l'index) : `Rai { x0, z, y0, y1, demi, dir, longueur, force?, couleur?, f? }` (prisme additif depuis une ouverture du plan x = x0, faces vues par la tranche effacées : pas d'arête dure), `Lustre { at, f, plafond, r?, n?, force?, graine? }`, `Chandelier { at, f, graine?, force? }`, `Applique { at, f, normale, graine?, force? }`, `Chandelle { at, f, graine?, h? }`.

## `REPERES_TRIBUNAL`
- `juge { at [0, 1.2, −5.85], yaw 0, assise [0, 1.68, −5.95] }` (pupitre à 1,98 : tête et épaules dépassent) ; `marteau { at [−0.55, 1.98, −4.98], yaw 72 }` (à la droite du juge, manche vers son épaule).
- `jures[12]` `{ at, yaw −90, assise }` : 0-5 rang de devant (x 3,3, plancher), 6-11 rang de derrière (x 4,2, marche de 0,4), z −4,3 … −0,9.
- `accuse { at [0, 0.25, −0.25] (debout dans le box), yaw 180, assise [0, 0.7, 0.32] }` ; main courante du box à 1,07.
- `public[6]` `{ at (debout devant le 1er banc, z 2,55), yaw 180 ± 12 (tournés vers l'accusé), assise }`, x −3,6 … 3,6 ; `rangsPublic` [2.9, 4.0, 5.1, 6.2] (devant des assises, hauteur 0,47) pour des figurants assis ; `greffier`.

| Caméra | pos → cible, focale | Cadre |
|---|---|---|
| `s11` → `s11Fin` | [−1.3, 3, 6.6] → [0.3, 1.55, −2.6] 54° puis [−0.8, 2.45, 4.4] → [0.15, 1.4, −2] 48° | ensemble depuis le fond au-dessus du public : accusé au centre, juge et draperie en haut, jurés à droite, rais à gauche |
| `s11Accuse` | [−1.45, 1.9, −4.05] → [0.05, 1.45, 0.5] 40°, bokeh | contrechamp côté juge : l'accusé de face (tête vers y ≈ 750 px), public flou derrière |
| `s12Juge` | [0.9, 1.3, −1.7] → [0.05, 2.45, −5.7] 44° | le juge en contre-plongée, draperie |
| `s12Marteau` | [0.85, 2.45, −4.5] → [−0.42, 2.2, −5.12] 40°, bokeh | gros plan de profil du marteau (prévu pour `main` = true) |

## Limites connues
- Vérifié sur 2 séries d'images fixes avec des pavés (pas de séquence, pas les vrais personnages) : recaler `s11Accuse` sur le vrai Holmes.
- En gros plan du marteau, le dessus du pupitre (bois clair à grain) occupe le bas du cadre : pas de juge derrière si l'on ne le pose pas.
- Les rais gardent un léger bord visible quand on les regarde de près en enfilade (`s11Accuse`) : baisser `rais` à 0,6 si un visage passe dedans.
- Chapeau : fond de feutre brun clair sous 30 papiers crème qui se chevauchent, liseré lumineux au bord, ruban rouge à boucle ; pouce et index pincent le papier (plus clair, plié, tourné vers la caméra en fin de geste). Le haut de la manche sort du cadre en fin de pioche (voulu).
- Fenêtres à l'ouest seulement : une caméra tournée vers l'ouest regarde les vitres en contre-jour (lumineux mais blanc).
