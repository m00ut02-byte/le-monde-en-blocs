# KIT — Short « Le capybara mange ses crottes. Exprès. »

Storyboard (source de vérité pour le contenu, les sous-titres et le minutage) :
`storyboards/capybara-crottes/STORYBOARD.md`.

Le même code est rendu dans **4 styles** : `flat`, `crayon`, `papier`, `aquarelle`.
Le style vient du contexte (`StyleProvider`). **Ne jamais coder un style en dur.**

## Règles absolues
1. **Tout dessin passe par les primitives du kit** : `Fill`, `Stroke`, `Ground`, `Capi`, `Blade`, `Tuft`, `Poop`, `Sparkle`, `Caption`. Jamais de `<path fill=…>` ni de `<text>` brut : sinon ce dessin ne changera pas de style. Les transformations (`<g transform>`), les `opacity`, les `clipPath`/`mask` sont autorisés autour des primitives.
2. **Tout le texte à l'écran passe par `<Caption>`.** Pour un compteur ou un mot-clé, utiliser `Caption` avec `y`/`size`/`strong`.
3. **Ne pas modifier** `src/capy/style.tsx`, `Capi.tsx`, `props.tsx`, `timing.ts`, `KIT.md`, ni les autres chapitres. Si tu as besoin d'un nouvel accessoire (bactérie, lapin, poubelle, soleil, flèche…), crée-le **dans ton fichier de chapitre**, à partir des primitives.
4. Pas d'image, pas de nouveau paquet npm, pas de son (la bande-son est faite à part, calée sur la même grille).
5. Ton fichier : `src/capy/chapters/ChN.tsx`, qui exporte `ChN: React.FC` (déjà créé en version provisoire, à remplacer).

## Temps
- `useCurrentFrame()` est **local au chapitre** (0 = début du chapitre).
- `import { beatClock } from '../timing'` puis `const t = beatClock(START_BAR)` : `t(5, 3)` = image locale de **M5.3**, et `t(5, 3, 0.5)` = une croche plus tard.
- 30 i/s, 1 temps = 18 images, 1 mesure = 72 images. Les **actions importantes tombent sur les temps** du storyboard.
- Outils d'animation : `src/anim/motion.ts` (`kf` images clés + easing, `E` easings, `wobble` / `wobbleCos` rebonds amortis, `bump`, `blinkAt`, `saccade`, `noise`). `spring` de Remotion est aussi disponible.

## Image
- 1080 × 1920. Chaque plan s'écrit `<AbsoluteFill><Frame tint={…}> …dessin… </Frame> <Caption … /> </AbsoluteFill>`.
- `Frame` fournit les définitions SVG, le fond du style, le calque d'encre et le grain.
- **Zones sûres (téléphone)** : rien d'important dans les 220 px du haut, les 330 px du bas, ni les 140 px de droite (interface TikTok/Shorts).
- **Sous-titre principal : `y` entre 1380 et 1560** (défaut 1430). Accroches/mots-chocs : `strong`, souvent plus haut (y ≈ 330 à 420).

## Teintes de fond (`Frame tint`) par chapitre
| Ch. | tint | ambiance |
|---|---|---|
| 1 | `PAL.sky` | pré, jour |
| 2 | `PAL.sky` | pré, jour |
| 3 | `'#2B4A5C'` | vue « radiographie » sombre, intérieur du ventre |
| 4 | `'#F3D9A4'` | plateau « présentation de produits » chaud |
| 5 | de `'#F6C9A0'` (aube) vers `PAL.sky` | le matin |
| 6 | `PAL.sky` | pré, jour, carte de fin |

## Capi (src/capy/Capi.tsx)
- `<Capi pose={{ x, y, scale, flip, squash, rot, headTilt, hop }} face={{ lid, happy, surprise, look, chew, puff, belly, xray }}>{enfants}</Capi>`
- Origine = au sol sous le corps, tourné vers la droite. Taille ≈ 580 × 370 à l'échelle 1.
- **Pose « maison »** (continuité entre chapitres) : `x: 470, y: 1250, scale: 1.25`, tourné à droite, sol `<Ground y={1250} />`. **Chaque chapitre commence et finit dans cette pose**, sauf si le storyboard dit le contraire (ch. 3 : on bascule en vue radio, puis on revient).
- Visages : blasé = défaut (`lid 0.45`) · mâche = alterner `chew` 0↔0.8 environ toutes les 4-5 images · surpris = `surprise: 1` · content = `happy: 1` · regard caméra = `look: 0` · joues pleines = `puff` · ventre gonflé = `belly` · radio = `xray: 1` (corps transparent avec contour, enfants dessinés à l'intérieur).
- Les enfants de `<Capi>` sont dessinés **entre le corps et la tête**, dans le repère de Capi : idéal pour l'intestin en vue radio. Repère : corps ≈ x −240…180, y −300…−70 ; tête x 110…342, y −360…−170 ; œil (236, −300) ; museau/bouche ≈ (300, −200).

## Accessoires (src/capy/props.tsx)
`Blade`, `Tuft`, `Poop` (`kind: 'dure' | 'molle'`), `Sparkle` (ressort à `delay`), `Caption` (`text, from, to, y, size, strong`), `useInk()` = couleur d'encre du style.
Primitives (src/capy/style.tsx) : `Fill({ d, color, shade, outline, opacity, detail })`, `Stroke({ d, color, width, opacity, dash })` (`dash` 0→1 = trait qui se dessine), `ell`, `rrect`, `Ground`, `PAL` (palette), `darken`/`lighten`/`mix`.

## Animation vivante (exigence de l'utilisateur)
Jamais de personnage figé : squash & stretch marqués (10-20 %), anticipation avant chaque action, ressorts avec dépassement, mouvements secondaires (rebond de tête, oreilles), clignements, petites respirations. Rien d'immobile plus d'une seconde. Entrées d'objets « qui claquent » (ressort), sorties nettes. Un plan doit se lire en un coup d'œil sur téléphone : gros sujets, contrastes forts, un seul message à la fois.

## Vérification (obligatoire avant de rendre)
```bash
npx remotion still src/capy/entries/chN.ts ChN-flat out/capy/chN/flat_f0060.png --frame=60 --scale=0.5 --log=error
```
- Rends **au moins 4 instants clés × les 4 styles** (`ChN-flat`, `ChN-crayon`, `ChN-papier`, `ChN-aquarelle`), assemble une planche (`ffmpeg … hstack/vstack` ou `tile`), **regarde-la** (outil Read sur le PNG), corrige, recommence.
- Vérifie : lisibilité sur téléphone, rien dans les zones interdites, sous-titres exacts (texte et timing du storyboard), continuité (pose maison au début et à la fin), aucun élément cassé dans un des 4 styles.
- Typage : `npx tsc --noEmit -p .` et ne regarde que les erreurs de **ton** fichier (les autres chapitres sont construits en parallèle).
