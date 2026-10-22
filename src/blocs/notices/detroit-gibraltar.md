# Notice « détroit » (vidéo 13, Gibraltar) : `Detroit`, `MurBlocs`, `DigueRoche`, `Cascade`

Fichiers : `src/blocs/gibraltar/decors/Detroit.tsx` (composants, réexporte repères et looks), `decors/detroit/relief.ts` (relief par époque, mailleur en colonnes sur l'atlas du kit, nappes d'eau du kit), `decors/detroit/flot.ts` (ruban d'eau en blocs piloté par uniformes), `decors/detroit/reperes.ts`. Import : `from '../decors/index'` ou `'../decors/Detroit'`. Banc d'essai : `GibraltarTestDetroit` (`tests/TestDetroit.tsx`, 300 images). Images : `out/blocs/gibraltar/detroit/planche.png`, `cascade.mp4`.

Monde : **1 unité = 10 m**, +X = est (Méditerranée), +Z = sud (Maroc), mer à y = 0. Goulet de 1 400 à x = 0 (Espagne z = −700, Maroc z = +700), rocher de Gibraltar (84 de haut : exagéré ×2 pour se lire en S01) à x ≈ 1 000, z ≈ −1 000 ; djebel Musa à [760, 85, 1010]. Reste du relief non exagéré (sierras ≈ 80-110, Rif plus haut). Ancien : colonnes de 80 m et marches de 10 m au centre (x −400…960, |z| < 560), ravines sur la pente, 520 rochers épars. Maillages construits une fois par époque, rien n'est remaillé à l'image.

## Composants (tous prennent `f` = image globale)
| Composant | Props | Rôle |
|---|---|---|
| `Detroit` | `epoque` 'aujourdhui' (défaut) / 'ancien', `courant` 0…1 (défaut 0,6), `cargos` (défaut true) | aujourd'hui : rives méditerranéennes (maquis olive, herbe sèche dorée, roche ocre, plages), 5 villes blanches à toits ocre, 4 cargos qui passent, mer du kit (hauts-fonds turquoise → bleu profond), traînées d'écume qui filent vers l'est. ancien : pont de terre brun, chenal de 4 km (\|z\| < 185) taillé dans la pente, océan seulement à l'ouest du seuil (x < −6), bassin vide à l'est (sol clair, plaques de sel) ; les traînées convergent vers le chenal |
| `MurBlocs` | `blocs` 0…47 (fractionnaire), `retire` 0…1 | 47 blocs gris de 30 × 30 (dessus à y = 26), posés du nord (i = 0) vers le sud (i = 46 = dernier, sur la plage marocaine). Chaque bloc : chute de 140 étirée (p 0 → 0,5), écrasement 15 % + rebond amorti, gerbe blanche à l'entrée dans l'eau (poussière s'il est sur la plage), anneau d'écume, puis remous contre le mur. `retire` : le dernier bloc se lève (étiré), passe en arc et se repose sur la plage (`REPERES_DETROIT.mur.retire`) avec poussière. `poseBlocMur(i, blocs, retire)` donne base/échelle/rotation (pour accrocher les mains de Mondo) |
| `DigueRoche` | `fissure` 0…1, `cede` 0…1 | seuil de roche brune (3 × 20 blocs de 20, x −12…52, \|z\| < 200, de y = −20 à ≈ +8, encoche au milieu) ; écume de l'océan contre sa face ouest. `fissure` : zigzags sombres sur la face est et le dessus, jets qui suintent (> 0,35), filet d'eau par l'encoche qui dévale la pente (> 0,5) ; tremblement (> 0,75). `cede` : les blocs de \|z\| < 150 basculent et dévalent la pente, du milieu vers les bords, gerbe à la brèche. Poser `<Cascade debit>` par-dessus dès `cede` ≈ 0,3 |
| `Cascade` | `debit` 0…1, `arc` (true), `versCam` (V3, tourne l'arc-en-ciel), `rocher` (true : rocher de Mondo), `tour` (false : tour de 330 m pour l'échelle), `brume` (multiplicateur, 1) | ruban d'eau en blocs (colonnes de 60 m, marches qui moussent, couleur qui file vers l'aval, écume aux bords et au front) de x = −170 à 760 ; `debit` 0 → 0,4 : le front dévale ; → 0,6 il s'élargit à 3,8 km ; → 0,8 il s'épaissit. Bouillons de blocs d'écume qui roulent, gerbes énormes au pied, lac qui se forme (y ≈ −156 → −150), brume (> 0,3), arc-en-ciel (> 0,55) |
| `RocherMondo`, `TourEchelle({ at })` | — | posés par `Cascade` ; utilisables seuls |

## Repères (`REPERES_DETROIT`)
- `mur` : `n` 47, `cote` 30, `haut` 26, `baseBloc(i)`, `dernier` (base du bloc 46), `dessusDernier` [0, 26, 695], `retire` (où il est reposé), **`mondo { at, yaw: 70, echelle: 14 }`** : Mondo debout sur la plage à gauche du dernier bloc (vu des caméras s01Fin / s13Pres).
- **`rocherMondo { pied, sommet, echelle: 8, yaw: −60 }`** : rocher au bord du flot, rive sud (x 236, z 214), `sommet` = où poser ses pieds.
- `digue` (x0, x1, demi 200, yBase −20, yDessus 8, breche 150), `chenal` (`fond(x)`, `surface(x, ep)`, xPied 560, yPied −160), `tourEchelle`, `rocherGibraltar`, `djebelMusa`, `hauteurSol(x, z, epoque)`.
- `cameras` (pos → cible, focale) et `ombres` (demi-taille à passer à `<Stage shadowSize>`) :

| Caméra | Cadre | ombres |
|---|---|---|
| `s01` [−520, 560, 880] → [230, 0, −300], 44° (≈ 22°) | 3/4 : le mur en diagonale sur toute la largeur, écume côté Atlantique, côte espagnole au-dessus de la moitié, Rocher au fond | 1100 |
| `s01Fin` [−150, 62, 925] → [12, 18, 712], 40° | rapproché : dernier bloc + plage (place de Mondo) | 160 |
| `s09` [330, 92, 300] → [−10, −6, 0] ; `s09Pres` [150, 30, 120] → [10, −2, 0] | la digue vue de la pente, océan plein derrière | 380 / 180 |
| `s10` [860, −95, 330] → [240, −70, −10], 42° | du bassin, la cascade tombe vers nous (brume : passer `brume={0.4}`) | 900 |
| `s10Profil` [470, 10, 470] → [290, −60, 60], 44° | de profil depuis la rive sud, avec `tour` (330 m, ≈ 300 px de haut) au premier plan | 700 |
| `s10Mondo` | rocher de Mondo au premier plan, flot derrière | 220 |
| `s10Plongee` [−90, 55, 150] → [420, −130, −10], 46° | du seuil, on regarde le flot dévaler | 700 |
| `s13` = `s01`, `s13Pres` = `s01Fin` | aujourd'hui, courant tranquille | |

## Looks
`LOOK_DETROIT_SOLEIL` (soleil d'après-midi à l'ouest-sud-ouest, mer turquoise et bleu profond, ciel bleu, brume légère), `LOOK_DETROIT_ANCIEN` (soleil à l'est-sud-est derrière les caméras de S10 : l'arc-en-ciel est du bon côté ; ciel orangé poussiéreux, roche brune). `lookDetroit('soleil' | 'ancien', cam)` recale la brume selon le recul : à utiliser.

## Exemple
```tsx
const cam = R.cameras.s01;
<Stage width={W} height={H} cam={cam} look={lookDetroit('soleil', cam)} shadowSize={R.ombres.s01} frame={f}>
  <Detroit f={f} courant={0.7} />
  <MurBlocs f={f} blocs={47 * rampe(f, a, b)} />
</Stage>
// S09-S10 : <Detroit f={f} epoque="ancien" courant={debit} /><DigueRoche f={f} fissure={..} cede={..} /><Cascade f={f} debit={..} versCam={cam.pos} />
```

## Limites connues
- Vue `s10` (depuis le bassin) : la brume et la brume du look blanchissent le haut de l'image ; passer `brume={0.3…0.5}`. Les plans `s10Profil`, `s10Plongee`, `s10Mondo` sont les plus lisibles.
- Flot (retouche) : nappe épaisse bleu profond / turquoise à stries de courant claires, écume sur les grandes marches, les bords, le front et le pied ; bouillons seulement le long des bords ; brume au pied seulement. Opaque (pas de vraie transparence) ; de profil, les stries font un peu « carrelage vitré ».
- Relief ancien : les terrasses sont plus fines mais se lisent encore en gradins ocre en plan serré (`s10Mondo`, `s09`). Petit raccord possible au bord de la zone fine (x = 960, |z| = 560).
- Profondeur : near 0,05 / far 4 000 du kit ; pas de scintillement vu, mais éviter les caméras à plus de 2 500 du sujet.
- Mondo n'est pas posé par la brique (le banc d'essai met un cube bleu de sa taille conseillée).
