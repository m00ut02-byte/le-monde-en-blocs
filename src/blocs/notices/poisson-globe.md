# Poisson-globe (vidéo 9) — `src/blocs/persos/PoissonGlobe.tsx` + `persos/poissonglobe/`

Échelle 1 unité = 10 cm. Longueur ≈ 1,2, hauteur 0,6, largeur 0,55. **`at` = centre du corps** ; à ras du sable : `at.y = sable + Y_NAGE` (0,45, ventre à 0,15). Regarde +Z à yaw 0, +X = son flanc gauche. Fonction pure de `f` (image locale).

```tsx
<PoissonGlobe f={l} at={[x, Y_NAGE, z]} yaw={90} variante="male" action="labourer" fatigue={0.6} />
<PoissonGlobe f={l} suite={[[0, 'nager'], [30, 'labourer'], [90, 'juger']]} />   // fondu 6 i., déplacements cumulés
<Oeufs f={l} at={[0, 0, 0]} ponte={0..1} eclosion={0..1} n={36} rayon={0.28} />    // at.y = sable
```
Props : `f`, `at`, `yaw`, `variante` ('male' | 'femelle'), `action` | `suite`, `regard` [x, y] −1..1, `joues` 0..1, `fatigue` 0..1, `taille`, `graine`, `sol` (y du sable, défaut at.y − 0,45), `sable` (couleurs | false), `bulles` ; options : `vitesse` (u/image), `rayon` (virage ; > 0 vers son +X), `cap` (gene/camera), `pas` (labourer), `regardArriere` (eloigner).

Actions : `nager` (0,025 u/i), `stationnaire`, `labourer` (poussée toutes les `LABOUR.periode`=16 i., avance `pas` 0,12, gerbes), `coquillage` (3 coups de museau, `COQUILLAGE`), `juger` (recule 0,45, tête penchée, œil plissé, hoche), `gene` (sursaut puis se tourne vers `cap`, joues rouges, yeux fuyants), `emu` (figé, yeux brillants, joues gonflées), `pirouette` (`PIROUETTE` : appel 6, tour fini à 26), `inspecter` (lent 0,012, critique, regard au sable), `pondre` (`PONTE` : posée à 14, ponte 22→50), `garde` (0,018, regard qui balaie), `chasser` (`CHASSE` : sprint 0,9 à 13, « ouste », revient), `eloigner` (accélère jusqu'à 0,05, regard en arrière), `camera` (se tourne vers `cap`, clignement lent, sourire puis air décidé).
Vie permanente partout : pectorales qui frétillent, dorsale/anale, queue, flottement, roulis, clignements, sauts de regard, écrasement-étirement, bulles.

Outils : `reperesPoisson(props)` → `{ centre, museau, nageoires: [g, d], sillon (sable, derrière la queue), ponte (sable, sous le ventre), sol, avant, cap }` ; `capVers(props, cam.pos)` (props sans `cap`) ; `departCercle(centre, rayon, angle)` → `{ at, yaw }` pour tourner autour d'un point avec `rayon` (garde, inspecter). Éclat de coquillage poussé : le poser à `museau` + 0,05 vers l'avant. Constantes : `Y_NAGE`, `GEOMETRIE_POISSON`, `PAL_POISSON`, `COULEURS_SABLE`.

Banc : `PoissonGlobeTestPoisson` (15 × 20 images ; `--props='{"essai":"pirouette","vue":"moyen","az":50,"variante":"femelle"}'` ; az 0 = profil, 90 = face), planche `out/blocs/poissonglobe/poisson/planche.png`.

Forme (retouche) : corps en goutte fait de 8 tranches le long de Z, chacune en 3 pavés en croix (rond de face), museau en 2 gradins, grande caudale en éventail (3 lames). Yeux ronds pixel sans cadre (iris doré, pupille, reflets), paupière couleur peau, sourcils pixel. Mâle brun-beige chaud semé de points blancs, ventre crème ; femelle sable doré, quelques taches pâles.

**Lumière conseillée aux chapitres** (gros plan et plan moyen sous `SOUS_L_EAU` / looks de mer) : une lumière chaude d'appoint venue de la caméra, sinon le brun vire à l'olive et le crème au bleu :
`<directionalLight position={cam.pos} color="#ffc98f" intensity={0.9} />` (cible par défaut à l'origine : la placer près du poisson si on est loin du centre, via un `target`). Le banc l'allume par défaut (`"chaud": false` pour comparer).

Limites : les bulles passent devant la bouche de face (prop `bulles={false}` pour un gros plan de visage) ; les grains de sable tombent sur un sable plat (`sol`), pas dans le relief du cercle ; la ponte ne crée pas les œufs : poser `Oeufs` à `ponte` avec `ponte = (l − 22) / 28` ; les larves suivent `eclosion`, pas le temps ; pas de gonflement en boule (voulu).
