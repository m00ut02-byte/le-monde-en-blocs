# Notice « mer-chaloupe » : mer de nuit, tempête et aube, trois-mâts, iceberg, glaçon, navire lointain (vidéo 11)

Monde du contrat : 1 unité = 1 m, mer au repos à y = 0, +X = est, +Z = sud. **La lune est au nord (−Z), à 16°** et le soleil de l'aube au nord-nord-est (7°) : filmer vers le nord pour le contre-jour (liserés, chemin argenté). Banc d'essai `ChaloupeTestMer` (`chaloupe/tests/TestMer.tsx`, 5 tableaux de 60 images) ; planche `out/blocs/chaloupe/mer/planche.png`, script d'images fixes `out/blocs/chaloupe/mer/stills.mjs`.

## Fichiers
- `chaloupe/decors/Mer.tsx` : `Mer` + réexporte tout le reste (importer de `../decors/Mer` ou de `../decors/index`)
- `decors/houle.ts` : `houle`, `poseSurHoule` (signatures d'origine), plus `penteHoule`, `amplitudeHoule`, `GLSL_HOULE`
- `decors/mer/ocean.ts` (maillage et shader), `ciel.tsx` (lune, nuages, brume, pluie), `navires.tsx`, `glace.tsx`, `paves.ts` (pavés à texture répétée), `looks.ts`

## Emploi
```tsx
import { Mer, TroisMats, Iceberg, Glacon, poseGlacon, NavireLointain, LOOK_MER_NUIT, REPERES_MER as RM } from '../decors/Mer';
<Stage width={1080} height={1920} cam={RM.cameras.s01} look={LOOK_MER_NUIT} frame={f} shadowSize={14}>
  <Mer f={f} look="nuit" />                      {/* force par défaut 0,55 ; passer la MÊME force aux bateaux */}
  <Chaloupe f={f} force={0.55} charge={1} />     {/* la mer est découpée automatiquement dans la coque */}
</Stage>
```
`frame={f}` = image GLOBALE sur le Stage ET sur `Mer` (la houle et l'eau ne sautent pas d'un plan à l'autre).

## API
- `Mer { f, look? 'nuit'|'tempete'|'aube' = 'nuit', force? (défaut nuit 0,55 · tempête 1 · aube 0,12), pluie? 0…1 = 0, brume? 0…1,5 = 1, centre? [x, z] = [0, 0], brumeRayonMin? = 0, masques? MasqueMer[] (3 au plus), astre? = true, voile? 0…1 (nuages devant la lune, défaut 0,55), ecume? = 1, hauteurPluie? = 0 }`
  - `centre` : zone détaillée ; la houle est pleine jusqu'à 250 m du centre puis s'aplatit (650 m). Mettre la cible de la caméra (ex. S02 : `[cible.x/2, cible.z/2]`). La brume en anneaux (45, 85, 150, 260, 480 m) et la pluie (±18 m) sont centrées dessus.
  - Masques : `brancherMasqueChaloupe` (brique chaloupe) est branché sur la mer : `<Chaloupe>` vide sa coque tout seul. Pour le canot : `masques={[masqueCanot(x, z, lacet)]}` (`masqueChaloupe(x, z, lacet)` existe aussi).
  - Astre : lune voilée (disque pixel, halo, voile nuageux) la nuit ; `SoleilBrume` de Londres à l'aube ; rien en tempête.
- `houle(x, z, t, force)`, `poseSurHoule(x, z, t, force, L, l)`, `penteHoule(x, z, t, force) → [dh/dx, dh/dz]`, `amplitudeHoule(force)` (0,12 m → 1,07 m). 5 trains de vagues, houle principale de 22 m venant du nord (−Z vers +Z), crêtes pointues par gros temps. t = f / 30.
- `TroisMats { f, at? = RM.troisMats.at, lacet? (deg, 0 = proue +X, 90 = −Z) = 70, force? = 0,55, coule? 0…1, choc? 0…1, lanternes? = true, lumieres? = true, passagers? = true, agitation? 0…1 }`
  - `coule` : gîte 0 → 0,3 ; proue qui plonge (−29°) et poupe levée 0,25 → 0,85 ; s'enfonce de 62 m jusqu'à 1 (rendu `null` à 1).
  - `choc` : secousse amortie, recul de 0,6 m, 34 éclats de bois et de glace jetés de l'étrave (visibles tant que 0 < choc < 1 ; durée simulée 1,6 s).
  - Repère : 35 m de long, pont à 2,6 m (gaillard d'arrière 4,7 m), mâts de 26 / 30 / 23 m. `LANTERNES_TROIS_MATS`, `demiLargeurTroisMats(x)`, `hauteurPontTroisMats(x)`.
- `Iceberg { at? = RM.iceberg.at, lacet? = 20, echelle? = 1 }` : blocs de 1 m, `HAUTEUR_ICEBERG` = 38 m de grille dont ≈ 34 au-dessus de l'eau, 46 × 36 m à la base, 8 m sous l'eau (visibles à travers la mer).
- `Glacon { at, f, force?, taille? = 1 }` + `poseGlacon(at, f, force, taille) → { pied, roulis, tangage }` : poser Mondo sur `pied` avec la même rotation. `GLACON.dessus` = 0,28 m.
- `NavireLointain { f, approche? 0…1, azimut? = 175, loin? = 900, pres? = 230, lumiere?, brume?, force? }` : trois-mâts aux voiles blanches, matières sans brume du Stage (il ne se noie pas), voile de brume calculé selon la distance.
- Aussi : `BrumeMer`, `LuneVoilee`, `Pluie`, `BancsNuages` (utilisables seuls), `LOOKS_MER`, `STYLE_MER`, `DIR_LUNE`, `DIR_SOLEIL_AUBE`.

## Looks
`LOOK_MER_NUIT` (bleu nuit, lune froide à 16° nord, expo 1,15, eau bleu acier, chemin argenté), `LOOK_MER_TEMPETE` (ardoise, brume serrée 18-300 m, eau plus agitée), `LOOK_MER_AUBE` (rose et gris perle, soleil à 7°, expo 0,8, brume du ciel). Fondre avec `mixLook` du kit (passer alors le `look` de `Mer` le plus proche).

## `REPERES_MER` (caméras conseillées, cadre 1080 × 1920)
| Caméra | pos → cible, focale | Cadre |
|---|---|---|
| `s01` → `s01Fin` | [−9, 11,5, 12,5] → [0,4, 0,1, −0,6], 46° → [−7, 9, 9,8], 44° | plongée 3/4 arrière, chaloupe en diagonale, eau pailletée tout autour (lent zoom) |
| `s02` | [9, 4,2, 12] → [2, 10, −70], 50° | trois-mâts 3/4 arrière en silhouette, lune et iceberg derrière, glaçon de Mondo (`RM.glacon.at`) en bas à gauche (y ≈ 1 580) |
| `s03` | [6, 2,2, −8] → [0, 9, −60], 46° | le trois-mâts qui sombre vu de près de l'eau ; canot `RM.canot.depart → arrivee` |
| `s08` | [−2,2, 15,5, 4,2] → [0,2, 0, −0,2], 44° | vue de haut de la chaloupe |
| `s09` | [−6, 2,6, 6,5] → [2, 1,6, −30], 48° | aube : chaloupe en bas à droite, soleil à droite, voile à gauche du soleil (`approche` 0 → 1) |
| `s10` | [−3,2, 3,4, 4,6] → [0,6, 0,2, −0,2], 42° | bancs vides au matin |
| `s13` | [−1,6, 1,4, 0,4] → [−4, 1, −0,2], 40° | Holmes à l'arrière face caméra, soleil sur sa gauche (moitié du visage éclairée) |

Seules `s01`, `s02`, `s03`, `s09` ont été vérifiées en image ; `s08`, `s10`, `s13` sont calculées (à régler avec les personnages).

## Limites connues
- En contre-jour (S02, S03) le bas du cadre est une nappe argentée très claire (reflet du ciel près de la lune) : c'est voulu (jamais d'écran noir), mais une silhouette sombre posée dessus ressort fort. Pour moins d'éclat : `voile={1}` ou baisser `eau.reflet` du look.
- La brume en anneaux voile tout ce qui est derrière un anneau (navire lointain, iceberg) ; à l'aube la brume est déjà réduite (× 0,4). Sujet lointain trop voilé : `brumeRayonMin` ou `brume` plus bas.
- Le trois-mâts ne connaît pas la mer : pas de remous autour de la coque quand il sombre ; l'eau (opacité 0,96) cache la partie immergée. Ses voiles ont une lueur propre (toile translucide) : en plein jour elles seraient trop claires.
- Écume des crêtes en carreaux de 25 cm, bleutée la nuit (elle prend la lumière ambiante) ; en tempête elle reste assez discrète.
- Pluie : traits fixes dans le monde autour de `centre` (pas autour de la caméra) ; impacts posés sur la houle.
- Vérifié sur 2 itérations d'images fixes (9 vues), pas en séquence : la secousse du choc et les éclats n'ont pas été regardés en mouvement.
- Passe 2 (même API) : pluie en traits fins obliques de longueurs variées, impacts rares ; aube plus contrastée (ciel orangé → gris bleu, mer gris bleu sombre, soleil réduit) ; navire lointain par le flanc (coque sombre, 3 mâts, 9 voiles + foc) ; iceberg taillé par facettes (3 pics, nuance par facette). Planche : `out/blocs/chaloupe/mer/planche_passe.png`.
