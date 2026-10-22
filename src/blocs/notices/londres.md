# Notice « londres » : Londres en 1968, la Tamise dans la brume, et le bus rouge (vidéo 5, plans S01 à S05)

Un matin de brume sur la Tamise : soleil pâle et bas qui perce à côté du dôme, brume bleutée qui dissout le pied des façades, reflets de la ville dans l'eau, quais de pierre, entrepôts, clochers, cathédrale à dôme, palais à tour d'horloge, usine à quatre cheminées, pont à deux tours au loin, grues, cabines rouges, mouettes, remorqueur. **Le décor ne dessine pas le pont** : on pose `<Pont>` dedans. `npx tsc --noEmit -p .` passe. Vérifié sur images fixes avec le vrai `Pont` et des personnages en pavés.

## Fichiers
- `src/blocs/pont/decors/Londres.tsx` : `Londres`, `LOOK_LONDRES`, `REPERES_LONDRES`, `RefletTamise`, type `PropsLondres` ; réexporte `BusRouge`, `BUS`, `PropsBus`, `Clapot`, `Bouee`, `Mouette`, `Fumee`, `Chaland`, `Remorqueur`
- `src/blocs/pont/decors/londres/Bus.tsx` : le bus
- `src/blocs/pont/decors/londres/ville.ts` : tout ce qui ne bouge pas (une géométrie par matière, construite une fois)
- `src/blocs/pont/decors/londres/paves.ts` : pavés texturés de taille libre (`geometriesPaves`), textures pixel (granit, pavés, briques, pierre, ardoise, fenêtres), brume basse (`brancherBrume`, `BRUME_BASSE`)
- `src/blocs/pont/decors/londres/brume.tsx` : voiles de brume du fleuve, soleil qui perce, bancs de nuages
- `src/blocs/pont/decors/londres/vivant.tsx` : mouettes, bateaux, bouées, bois flottés, fumées, clapot
- `src/blocs/pont/tests/TestLondres.tsx` : composition `PontTestLondres` (300 images)

## Emploi
```tsx
import { Londres, BusRouge, Clapot, RefletTamise, REPERES_LONDRES as RL } from '../decors/Londres';
import { Pont, REPERES_PONT } from '../decors/Pont';
const cam = RL.cameras.s04;
<Stage width={1080} height={1920} cam={cam} look={RL.look(cam)} frame={f} {...RL.ombres(cam)}>
  <Londres f={f} />
  <Pont fondations="toujours" />
  <RefletTamise><Pont fondations="toujours" /></RefletTamise>
  {REPERES_PONT.piles.map((p) => <Clapot key={p.i} centre={[p.cx, 0]} demi={[1, 3.4]} f={f} />)}
  <BusRouge at={RL.bus.voie(u)} lacet={RL.bus.lacetVersEst} avance={u * RL.bus.longueurTrajet} f={f} />
</Stage>
```
Coordonnées du contrat : eau à y = 0, quais à y = 1,5, chaussée à y = 6, pont de x = −20 à +20. Le fleuve coule le long de Z.

**Le fond des plans est au SUD (+Z)** : monuments, soleil (azimut 45° = sud-est, hauteur 11°), chemin de paillettes. Les caméras se placent au nord du pont (z < 0) ou sur le pont et regardent vers le sud ou le sud-est. Vers le nord il n'y a que des immeubles et des entrepôts ordinaires.

| Prop de `Londres` | Défaut | Rôle |
|---|---|---|
| `f` | image courante | image GLOBALE : mouettes, fumées, bateaux, dérive de la brume |
| `brume` | 1 | 0 → 1,5 : brume basse des façades et voiles du fleuve |
| `teinteBrume` | `LOOK_LONDRES.fog` | couleur des voiles, à passer si le look est fondu avec un autre |
| `halo` | 1 | soleil qui perce (gros disque pâle, halo, voile de lumière par-dessus la ville) |
| `soleil` | `LOOK_LONDRES.sunDir` | direction du halo si le look change |
| `reflets` | true | copie retournée de la ville sous l'eau |
| `mouettes`, `bateaux`, `fumees`, `nuages` | true | à couper au besoin |

### `RefletTamise`
`<RefletTamise>{…}</RefletTamise>` : reflet dans l'eau de ce qu'on lui donne. Y mettre une **seconde instance** du pont (et du bus ou d'un personnage si l'on veut). Les matières sont remplacées par un aplat gris-bleu sans éclairage et coupées au niveau de l'eau (prop `brut` pour garder les matières d'origine). Le reflet du pont est donc une silhouette unie, sans joints ni numéros.

### `BusRouge` (6 × 2 × 3,6 ; regarde +Z à lacet 0)
Son visage est à l'étage pour rester visible par-dessus le parapet : les deux vitres avant de l'impériale sont ses yeux, la girouette est sa bouche.

| Prop | Défaut | Rôle |
|---|---|---|
| `at` | obligatoire | point de la chaussée sous son centre |
| `lacet` | 0 | cap en degrés (90 = vers l'est, −90 = vers l'ouest) |
| `f` | 0 | ronron du moteur, clignements (toutes les 76 images) |
| `avance` | 0 | distance parcourue : roues qui tournent, un rebond tous les 1,7 |
| `rebond` | 1 | ampleur des rebonds (0 = caisse immobile, 2 = cahots) |
| `grimace` | 0 | 0 → 1 : sourcils en accent circonflexe, yeux plissés, dents serrées, goutte de sueur, tremblement |
| `regard` | [0, 0] | −1…1, [vers sa gauche, vers le haut] |
| `ecrase` | 1 | écrasement (< 1) ou étirement de la caisse |
| `pique` | 0 | tangage ajouté en degrés |

`REPERES_LONDRES.bus.voie(u, sens)` donne sa position d'une ville haute à l'autre (x de −44 à +44, `sens` = −1 pour rouler vers l'ouest). La chaussée du pont ne fait que 3 de large : le bus roule à z = −0,5 vers l'est, +0,5 vers l'ouest, et deux bus ne se croisent pas.

### `Clapot`
`<Clapot centre={[x, z]} demi={[dx, dz]} f={f} force? bulles? niveau? graine? />` : liseré d'écume qui respire autour d'un rectangle posé dans l'eau ; `bulles` 0 → 1 pour le pont qui s'enfonce (S02).

## Plan du décor
| Élément | Où |
|---|---|
| Quais bas (y = 1,5, pavés, rails de grue, bollards, réverbères allumés) | de x = ±20 à ±34 |
| Ville haute (y = 6) derrière un mur de soutènement | au-delà de x = ±34 |
| Culées (elles prolongent la chaussée et les parapets du pont, passage voûté pour le quai) | x de ±20 à ±34, z de −2,8 à 2,8 |
| Quais sans entrepôt | ouest : z de −40 à 26 ; est : z de −26 à 40 |
| **Zone dégagée des piles de S05** | quai ouest, x de −33 à −21, z de −14 à −6 (12 × 8) |
| Cathédrale à dôme | rive est, (62, 53), sommet à y = 46 |
| Palais et tour d'horloge (cadrans allumés) | au bout du pont, rive est, juste au sud de la rue : tour en (75, 22), cadrans à y ≈ 46, sommet à y ≈ 65 ; parvis dégagé devant (x de 34 à 72, z de 4 à 50 : colonne, bus à l'arrêt, réverbères) |
| Usine à quatre cheminées | rive est, x 50 à 82, z 96 à 130 |
| Pont à deux tours | en travers du fleuve à z = 150 |
| Cabines rouges | (−33,35, 1,5, −16,2), (35,3, 6, −4,9), (−35,3, 6, 4,9), (22,2, 1,5, 7,5), (38,2, 6, 12) |
| Remorqueur et chaland | sur le fleuve vers z = 60 à 75, ils remontent lentement vers le pont sans l'atteindre |

## `REPERES_LONDRES`
- `yEau`, `yQuai`, `yChaussee`, `yParapet` (6,6), `xRive` (20), `quais`, `culee`.
- `quaiPiles` : `centre` [−27, 1.5, −10], `taille` [12, 8], `x0`, `x1`, `z0`, `z1`, `y`, `blocPeint` (centre du dessous du bloc du gros plan), `peintre`, `peintreLacet`.
- `parapet` : `y`, `zSud`, `zNord`, `acheteur` [−7.8, 6, 1.8] et `acheteurLacet` (−80), `pancarte` [−9, 6.6, 2.3], `poigneeGauche` [−0.62, 6, 1.8], `poigneeDroite`, `valise`. Les personnages se tiennent sur le trottoir sud (z de 1,5 à 2,1) : le bus passe à 0,3 d'eux.
- `bus` : `y`, `zVersEst`, `zVersOuest`, `lacetVersEst`, `lacetVersOuest`, `voie(u, sens)`, `longueurTrajet` (88), `dimensions`.
- `cabines`, `grues`, `soleil`, `azimutSoleil`, `looks`, `look(cam?)` (recule la brume de distance en grand recul), `ombres(cam)`, `camS02(xPile)`.

## Caméras conseillées (`REPERES_LONDRES.cameras`)
| Nom | pos → cible, focale | Cadre |
|---|---|---|
| `s01` | [−13.9, 7.3, 0.9] → [−7.96, 7.95, 1.73], 50° | caméra sur la chaussée, tournée vers l'est : l'acheteur et la pancarte à droite contre le parapet sud, le pont et ses lampadaires en enfilade, point de fuite à gauche (le bus qui roule vers l'est y entre par le bord gauche et s'éloigne), tour d'horloge au fond |
| `s01Soleil` | [−13.2, 7.35, −1.6] → [−8.6, 7.3, 2.0], 40° | variante en travers du pont (acheteur en [−9, 6, 1.8], lacet −115) : le dôme et le soleil derrière lui, sans enfilade ni bus |
| `s02` = `camS02(−4.5)` | [x − 9.5, 0.9, −13.5] → [x + 0.8, 4, 0], 50° | au ras de l'eau, presque de profil : la pile, deux demi-arches, l'impériale du bus au-dessus du parapet |
| `s03` | [1.5, 7.6, −3.6] → [0.2, 7, 1.8], 50° | par-dessus le parapet nord : les deux hommes au parapet sud, le fleuve qui s'enfonce dans la brume, pont à deux tours au fond à gauche. Un bus qui passe à ce moment remplit le cadre de rouge (volet possible, sinon l'éviter) |
| `s04` | [−32, 11, −27] → [−2, 4, 5], 64° | depuis le quai ouest : tout le pont en enfilade, dôme, soleil, cheminées ; quai au premier plan |
| `s05Pont` | [−19, 8.5, −17] → [−2, 4.4, 1.5], 50° | trois quarts plus serré pour le démontage |
| `s05Bloc` | [−27.2, 2.2, −16.2] → [−25.9, 1.85, −13.7], 30°, flou | très gros plan sur `quaiPiles.blocPeint` |
| `s05Quai` | [−33.2, 4.6, −21.5] → [−23.5, 2.4, −9.5], 46° | les piles au premier plan, le pont et le soleil derrière |

## Images de contrôle (`out/blocs/pont/londres/`)
- `planche.png` : S01, S02, S03 / S04, S05 (quai), bus en grimace. `i_*.png` : les mêmes en pleine taille, plus `i_s05Pont.png`. `visite.mp4` et `visite_planche.png` : la visite de 300 images (6 plans de 50 images).
- Mode exploration : `npx remotion still src/index.ts PontTestLondres x.png --frame=30 --gl=angle --log=error --props='{"vue":"s04","cam":{"pos":[…],"target":[…],"fov":50},"nus":true,"faux":true,"grimace":1,"brume":1,"regle":{"fogFar":300}}'` (`vue` : s01, s01Soleil, s02, s03, s04, s05Pont, s05Bloc, s05Quai, bus ; `faux` = pont bouche-trou gris ; `nus` = sans figurants).

## Limites connues
- Le décor est construit en coordonnées internes retournées (z interne = −z du monde) : dans `ville.ts`, `brume.tsx` et `vivant.tsx`, les z sont de signe opposé à ceux de cette notice. `REPERES_LONDRES`, `Clapot`, `Bouee` et `BusRouge` sont en coordonnées du monde.
- La brume basse n'agit que sur les matières de ce décor. Le pont, le bus et les personnages ne reçoivent que la brume de distance du Stage : au-delà de 60 unités ils ressortent plus nets que les façades voisines.
- Le soleil est caché par la cathédrale depuis une caméra au ras de l'eau (S02) : il n'en reste que la lueur. Il est dans le cadre pour `s01Soleil`, `s04`, `s05Pont`, `s05Quai` ; hors cadre à droite pour `s01` (le ciel y est uni, lavande, avec des bancs de nuages).
- Vu d'en bas (S02), on ne voit du bus que l'impériale. Les lampadaires du pont (x = ±4,5, ±12,5, ±19,25) passent devant lui : caler son passage entre deux lampadaires.
- Les voiles de brume du fleuve sont des plans en travers de l'eau, de z = 9 à 200 côté sud et de z = −46 à −182 côté nord : ne pas faire traverser un voile à la caméra (pas de caméra sur l'eau au sud de z = 8 ni au nord de z = −44).
- Pas d'écume du kit au pied des piles (l'eau ne connaît pas le pont) : utiliser `Clapot`. L'eau n'a pas de fond : les fondations du pont se voient à travers et font office de reflet des piles.
- `RefletTamise` remplace les matières une fois par matière : une matière dont la couleur ou l'opacité est animée garde dans le reflet sa valeur du premier rendu.
- Les façades sont des textures répétées (fenêtres tous les 2 × 3) : de très près (moins de 8 unités) elles sont plates. Les monuments sont faits pour être vus de loin.
- Le mur de la culée (texture de granit à gros blocs) n'a pas le grain du pont : la jonction se voit en `s05Quai`.
- Rien n'est construit au-delà de |z| = 220 ni de |x| = 280.
- La tour d'horloge n'est visible que des caméras tournées vers l'est (`s01`, gros plan du bus) ; le dôme que de celles tournées vers le sud-est. Aucun monument sur la rive ouest.
- Les mouvements (bus, mouettes, bateaux, fumées, clapot) ont été contrôlés sur la planche de la visite (4 images par seconde), pas image par image : un clignotement bref n'aurait pas été vu.
