# Notice « tunnel-decors » : prairie, conduit et île de la vidéo 6 (le trou à travers la Terre)

Trois décors aux cotes du contrat : trou carré 3 × 3 centré sur l'origine (x et z de −1,5 à +1,5), margelle de 0,25 de haut et 0,4 de large (de 1,5 à 1,9), sol à y = 0, +X = est, +Z = sud. Vérifié sur 9 images fixes avec des pavés bouche-trous (pas avec le vrai voyageur ni la vraie pelleteuse). Planche : `out/blocs/tunnel/decors/planche.png`.

## Fichiers
- `src/blocs/tunnel/decors/index.ts` : tout s'importe d'ici (`…/decors/index`), plus `REPERES_DECORS`
- `Prairie.tsx`, `Ile.tsx` (avec `Crabe`), `Tunnel.tsx`, `commun.tsx` (`Trou`, `TROU`, `boites`, `Couronne`)
- `src/blocs/tunnel/tests/TestDecors.tsx` : `TunnelTestDecors`, 9 vues de 30 images (props `vue` 0…8 et `cam` pour explorer)

## Emploi
```tsx
import { Prairie, Ile, Tunnel, LOOK_PRAIRIE, LOOK_ILE, LOOK_TUNNEL, REPERES_DECORS as RD } from '../decors/index';
<Stage width={1080} height={1920} cam={RD.cameras.s01} look={LOOK_PRAIRIE} frame={f}><Prairie f={f} /></Stage>
<Stage … cam={RD.cameras.s06} look={LOOK_TUNNEL(p)} frame={f}><Tunnel profondeur={p} defile={d} vitesse={v} f={f} /></Stage>
<Stage … cam={RD.cameras.s09} look={LOOK_ILE} frame={f}><Ile f={f} /></Stage>
```

## API
- `Prairie { f?, nuages? = true, semis? = true }` : herbe plate dans un rayon de 16, collines en gradins autour, 14 arbres (aucun à moins de 8 du trou), fleurs et touffes, nuages en blocs qui dérivent, tas de déblais 3 × 3 au sud-ouest (`RD.deblais` = [−4,5, 0, 3,5]).
- `Ile { f?, crabe? (false ou props partielles du crabe), regard? = [0, 0.9, 1.4], lune? = true }` : île de rayon ≈ 8,5, plage un bloc plus bas, mer à y ≈ −1,1, dune (dessus à y = 1) et deux palmiers au nord-ouest, lune visible au nord-ouest (`RD.lune`).
- `Crabe { at, yaw? (0 = regarde +Z ; il marche le long de son axe X), f, regard?, pinces? 0…1, pas? (phase de marche en radians), ech? = 1.3 }` ; `crabeAuto(f, regard)` = le jeu par défaut (va-et-vient de côté, pinces levées par moments, yeux sur `regard`, clignements).
- `Tunnel { profondeur 0…1, defile, f?, vitesse? 0…1, bout?, braises? = true, lampes? = true }` : caméra DANS le conduit (paroi du fond à z = −1,5, parois à x = ±1,5 de z = −1,5 à +3, rien devant) ; le voyageur à l'origine.
  - `defile` (unités) : il CROÎT pendant la descente (les parois montent), il DÉCROÎT pendant la remontée. Motif de 12 de haut qui boucle, aucun maillage reconstruit. Ordre de grandeur lisible : 0,3 à 1,2 unité par image ; au-delà le motif strobe.
  - strates selon `profondeur` (enfoncement d = 1 − |2p − 1|) : terre jusqu'à d = 0,05, roche grise 0,2, roche brune 0,4, manteau 0,62, noyau 0,84, graine ensuite ; ordre inverse après 0,5. Bandes de 13 de haut : la limite entre deux strates traverse le cadre.
  - `bout` : hauteur (y monde) où le conduit s'ouvre sur le ciel au-dessus du voyageur ; défaut min(p, 1 − p) × 120 (visible dans le cadre pour p > 0,95 ou p < 0,05) ; `null` = jamais. Ciel de jour avant 0,5, nuit étoilée après (par le look).
  - braises en petits cubes dès le manteau ; traits de vitesse blancs proportionnels à `vitesse`.
- `LOOK_PRAIRIE`, `LOOK_ILE` : `Look` ; `LOOK_TUNNEL(profondeur)` : `Look` (froid en haut, chaud et halo au centre).
- Aides : `STRATES` (6 couleurs), `NOMS_STRATES`, `strateA(p)` (indice continu 0…5,95), `couleurStrate(p)`, `chaleurTunnel(p)` 0…1, `enfoncement(p)`, `Trou { pierre?: 'gris' | 'sable' }`, `TROU`.

## `REPERES_DECORS`
- `trou { demi 1.5, margelle { largeur 0.4, hauteur 0.25, exterieur 1.9 }, bordSud [0, 0.25, 1.7], areteSud [0, 0.25, 1.5], centre }`
- `voyageur { at [0, 0, 2.2], lacet 180, departElan [0, 0, 6.5] }` ; `pelleteuse { at [5.6, 0, −0.4], lacet −90 }` ; `deblais` ; `crabe` [−2.9, 0, −0.3] ; `lune` ; `tunnel { demi, voyageur [0, 0, 0], zFond −1.5 }`

| Caméra | pos → cible, focale | Cadre |
|---|---|---|
| `s01` | [1.7, 2.5, −4.6] → [0.1, 0.75, 1.1], 44° | depuis le nord : le trou noir en bas, le voyageur de face au bord sud, déblais derrière, pelleteuse hors champ à gauche (reculer pour l'avoir) |
| `s05` | [−4.6, 2.3, −3.9] → [0.2, 0.8, 1.4], 46° | trois quarts depuis le nord-ouest : l'élan vient du sud |
| `s06` | [0, 0.3, 7] → origine, 49° | chute de côté ; le pavé de 1,9 fait 17 % de la largeur debout : resserrer (z ≈ 4,5) ou coucher le voyageur pour tenir les 30 % |
| `s07` | [0, 0, 5.8] → origine, 47° | le centre |
| `s08`, `s08Fin` | [0, −1.3, 7] → [0, 0.5, 0], 50° ; [0, −2.6, 6.6] → [0, 1.6, 0], 54° | remontée ; contre-plongée avec le carré de ciel étoilé |
| `s09` | [3.5, 0.8, 5.6] → [−0.4, 1.1, 0.5], 50° | trois quarts bas depuis le sud-est : lune et palmiers derrière, crabe à gauche du trou |

## Limites connues
- Le puits est un fût noir de 40 de profondeur (de y = −0,3 à −40) : un personnage qui y descend reste visible, éclairé sur fond noir ; c'est au chapitre de le faire disparaître. Les 30 premiers centimètres montrent la tranche du sol (herbe ou sable).
- Prairie : collines en gradins d'un bloc (tranches de terre visibles au loin) ; grille de 121 × 121, sol uni au-delà. Soleil au nord-est : filmer depuis le nord.
- Tunnel : les parois sont une matière maison non éclairée (pas d'ombres, pas de brume, fausses sans les effets du `Stage`) ; orange du voyageur peu contrasté sur le manteau rouge-orangé et sur le noyau jaune (prévoir un liseré ou les lampes) ; caméra à garder à x = 0 et z entre 4 et 8, sinon on voit le bout des parois latérales (z = +3).
- Île : la lumière vient du sud-est alors que la lune visible est au nord-ouest (triche) ; margelle « sable » grise sous la lune ; le crabe est dans la bande des sous-titres avec `s09`.
- Vérifié sur images fixes seulement (pas de séquence rendue) : défilement, crabe et braises non regardés en mouvement.
