# Castor (`src/blocs/castor/`)

Le castor en blocs de la chaîne : corps trapu, grosse tête au visage pixel (expressions par textures), incisives orange, queue plate. Tout est une fonction pure de l'image locale `f`. Créé pour la vidéo 1 (barrage), étendu pour la vidéo 3 (castors parachutés) : variante `geronimo` et dix actions. Les ajouts sont tous facultatifs ; sans eux le rendu est celui d'origine (contrôlé sur `BarrageLong`, voir « Non-régression »).

```tsx
import { Castor, ASSISE_CAISSE, imagesRetour, deplacementCastor } from '<…>/castor/Castor';
```

## Props de `<Castor>`

| Prop | Type | Rôle |
|---|---|---|
| `f` | `number` | image LOCALE de l'action (0 = début) |
| `action` | `ActionCastor` | voir les deux tableaux ci-dessous |
| `at` | `V3` | pivot : au sol sous le centre du corps (`nage` : à la surface ; `nageSousEau` : sous le ventre ; actions assises : centre du plancher de la caisse) |
| `yaw` | `number` | degrés autour de Y, 0 = regarde +Z |
| `taille` | `number` | 1 = adulte (≈ 1,2 bloc de long, tête 0,6 de large), 0,6 = jeune |
| `graine` | `string` | décale clignements, regards, oreilles : une graine par castor |
| `regard` | `[x, y]` | impose le regard, −1…1 (x > 0 vers +X local, y > 0 vers le haut) ; tourne aussi la tête |
| `cible` | `V3` | regarde ce point du monde (ignoré si `regard`) ; ne tient pas compte du déplacement ni du demi-tour interne des actions |
| `chuteA`, `cote` | | `ronge` : image de bascule de l'arbre et côté de la chute |
| `duree` | `number` | `grandit` |
| `surface` | `number` | `nageSousEau` : hauteur monde de l'eau |
| `signe`, `signeA` | `'?' \| '!'`, `number` | signe en voxels au-dessus de la tête |
| **`variante`** | `'geronimo'` | le vieux castor (voir plus bas) ; absent ou `'normal'` = castor d'origine |
| **`niveau`** | `1 \| 2 \| 3` | `sortCaisse`, `blase` : 1 un peu sonné, 2 paupières mi-closes, 3 totalement résigné |
| **`distance`** | `number` | `retourCaisse` : distance (taille 1) jusqu'au centre de la caisse, derrière lui (défaut `RETOUR_DISTANCE` = 1,7) |
| **`bord`** | `[hauteur, z]` | actions assises : dessus du bord avant où s'agrippent les pattes, taille 1 (défaut `ASSISE_CAISSE.bord` = [0,45, 0,42]) |
| **`vent`** | `number` | `caisseVent` : force du vent 0…1 (défaut 1) |

## Actions d'origine (vidéos 1 et 2, inchangées)

| Action | Ce qu'il fait | Constantes utiles |
|---|---|---|
| `idle` | respire, renifle, penche la tête, regarde autour | |
| `poseBuche` | claque une bûche au sol | `IMPACT_POSE_BUCHE`, `DUREE_POSE_BUCHE`, `BUCHE_POSEE`, `BucheCastor` |
| `porteBranche` | avance par bonds, branche en travers de la gueule | `PORTE_BRANCHE_*`, `cycleBranche(graine)` |
| `nage`, `nageSousEau` | nage en surface (sillage) ou sous l'eau (bulles) | `NAGE_VITESSE`, `avanceSousEau`, `NAGE_SOUS_EAU_*` |
| `tasseBoue` | trois coups (patte, patte, queue), en boucle | `TASSE_BOUE_CYCLE`, `TASSE_BOUE_COUPS` |
| `regardeCamera` | demi-tour vers la caméra, fier, clin d'œil | `CLIN_OEIL`, `DUREE_REGARDE_CAMERA`, `REGARD_CAMERA_YAW_DEPART` |
| `ronge` | ronge un tronc, l'arbre tombe (avec `<ArbreRonge>`) | `imagesRonge(chuteA)`, `ARBRE`, `RONGE_*` |
| `montreDents` | sourire, reflet métallique sur les incisives | `MONTRE_DENTS` |
| `dortHutte`, `mangeBrindille`, `perplexe`, `grandit` | | `BRINDILLE`, `PERPLEXE_SIGNE`, `GRANDIT_*`, `echelleGrandit` |

Aussi exportés : `deplacementCastor(action, f, taille?, cycle?, distance?)` (avance le long de +Z local), `poseCastor`, `regardVers`, `EMPREINTE` / `empreinteCastor` / `ecarterCastors` (placer un groupe sans chevauchement).

## Nouveautés de la vidéo 3

### Variante `geronimo`
`<Castor variante="geronimo" … />` : pelage gris-beige un ton plus clair semé de poils blancs, museau blanc, gros sourcils blancs EN RELIEF (ils suivent l'expression), moustaches et favoris blancs, poches sous les yeux, paupière lourde (l'œil ouvert garde une rangée de paupière). Se combine avec toutes les actions, anciennes et nouvelles. Type exporté : `Variante`.

### Actions

| Action | Plan | Ce qu'il fait | Images clés / constantes |
|---|---|---|---|
| `caisseVent` | L01 | assis dans la caisse, pattes agrippées au bord ; oreilles rabattues qui claquent, joues qui battent, yeux ronds à pupilles minuscules qui tressautent, bouche ouverte ; toutes les 64 images il regarde en bas (30-46) puis serre les yeux (44-56) | boucle ; prop `vent` |
| `caisseSerein` | L11 | même assise, bien droit, menton levé, une patte sur le bord, l'autre sur le cœur, petit sourire, oreilles qui frémissent ; il regarde à gauche et à droite (période 130) et gonfle le torse toutes les 92 images | boucle |
| `surchauffe` | L05 | affalé dans la caisse, halète (langue pendante en relief), joues écarlates, gouttes de sueur (cubes bleus), s'évente avec sa queue dressée à côté de la tête (côté +X), s'essuie le front toutes les 76 images (40-67) | boucle |
| `sortCaisse` | L08 | part assis, se tasse, bondit par-dessus le bord, se pose `SORT_CAISSE.avance` (1,1) plus loin, puis enchaîne sur `blase` du même `niveau` | `SORT_CAISSE = { envol: 6, sol: 17, fin: 54, avance: 1.1 }`, `avanceSortie(f)` |
| `blase` | L08 | pose tenue debout. 1 : tangue, pupilles désaccordées, trois étoiles tournent, secoue la tête (44-58 sur 64) ; 2 : immobile, paupières mi-closes, regard en coin, long soupir par le nez, queue qui tapote ; 3 : avachi, tête basse, il ne reste qu'une fente, gros soupir toutes les 104 images | boucle ; prop `niveau` (défaut 2) |
| `soupir` | L09 | se redresse en inspirant (0-11), tout retombe (épaules, tête, oreilles, queue), petit nuage au museau ; puis tient `blase` niveau 3 | `SOUPIR = { inspire: 0, expire: 11, fin: 28 }` |
| `retourCaisse` | L09 | l'enchaînement complet : soupir, demi-tour, marche traînante vers la caisse DERRIÈRE lui, saut dedans, second demi-tour en se redressant, s'assoit, croise les bras en boudant (tête détournée), tourne les yeux vers la caméra, lève un sourcil, puis tient la pose | `imagesRetour(distance)` → `{ soupir, expire, demiTour, marche, grimpe, dedans, retourne, assis, croise, regard, sourcil, fin }` ; `avanceRetour(f, distance)` |
| `assisCroise` | L09 | la fin seule : assis dans la caisse, bras croisés (f = 0), regard caméra (f = 14), sourcil levé (f = 26), puis tenue : clignements lents, oreille qui tressaille, « pff » par le nez toutes les 90 images. `f < 0` : pattes encore sur le bord | `ASSIS_CROISE = { croise: 0, regard: 14, sourcil: 26 }` |
| `fier` | L03, L11 | se dresse (anticipation), torse bombé, menton levé, poings sur les hanches, regarde lentement à gauche et à droite, claque de queue toutes les 40 images | `FIER.pose` = 12 |
| `file` | L10, L11 | file joyeusement : les bonds de `porteBranche` en plus vif, sans branche, grand sourire | `FILE_CYCLE` = 6 ; vitesse 0,05 bloc/image (1,5 bloc/s) à taille 1 |

Durées de `retourCaisse` : avec `distance` 1,7 → `fin` = 137 images (4,6 s) ; avec 1,3 → 127 ; le minimum (distance ≤ 1,16) est 123. Répartition : soupir 28, demi-tour 14, marche (distance − 1) / 0,04, saut 11, pivot 12, assise 7, bras 7, regard +14, sourcil +12. Pour raccourcir : démarrer l'action avant le plan, ou jouer `soupir` à part puis `assisCroise`.

### Le castor assis dans une caisse (`ASSISE_CAISSE`, taille 1 ; multiplier par `taille`)

- **Ancrage** : `at` du castor = **centre du plancher intérieur** (dessus des planches du fond). Il regarde **+Z local = le devant de la caisse**. `yaw` du castor = orientation de la caisse.
- `largeur: 0.76`, `profondeur: 0.8` : dimensions INTÉRIEURES minimales (X, Z).
- `bord: [0.45, 0.42]` : hauteur et z du dessus du bord avant où se posent les pattes. Si la vraie caisse diffère, passer la prop `bord` (les bras s'allongent jusqu'à 1,8 fois : rester entre 0,35 et 0,55 de haut, 0,35 à 0,5 en z).
- `murMax: 0.62` : au-dessus, les trois autres parois cachent la tête vue de côté.
- `tete: [0.64, 1.16]` : la tête dépasse entièrement ; `museau: 0.46` : le bout du museau passe au-dessus du bord avant.
- `eventail: { hauteur: 1.35, debordX: 0.85 }` : dans `surchauffe`, la queue monte jusque-là et déborde de la caisse du côté +X ; rien ne doit se trouver là (pas de sangle, pas de paroi haute de ce côté).
- `assisCroise` : il est juché 0,1 plus haut pour que les bras croisés (entre 0,5 et 0,7) passent au-dessus d'un bord de 0,45. Avec un bord avant plus haut que 0,5, les bras disparaissent.
- Balancement sous le parachute : mettre le castor DANS le pivot qui balance la caisse.

Caisse de `retourCaisse` : elle est à `distance × taille` derrière le castor, ouverture vers lui :
```ts
const a = (yaw * Math.PI) / 180;
const caisseAt: V3 = [at[0] - Math.sin(a) * distance * taille, at[1], at[2] - Math.cos(a) * distance * taille]; // même yaw que le castor
```
Pour `sortCaisse` : `at` = centre du plancher ; après `SORT_CAISSE.sol` il est à `at` + 1,1 × taille vers +Z local. Pour enchaîner une autre action ensuite, la placer à cet endroit.

## Exemple

```tsx
// L09 : Geronimo retourne tout seul dans sa caisse (f0 = image de début)
const D = 1.5, I = imagesRetour(D), l = f - f0;
<Caisse at={caisseAt} yaw={yaw} />
<Castor f={l} action="retourCaisse" distance={D} at={at} yaw={yaw} variante="geronimo" graine="geronimo"
        cible={l < I.demiTour ? teteDuGarde : undefined} />
// suivre le castor : at + deplacementCastor('retourCaisse', l, 1, undefined, D) le long de +Z local (valeur négative)
// le « clac » des bras croisés : I.croise ; le regard caméra : I.regard ; le sourcil : I.sourcil

// L01 / L11
<Castor f={f} action="caisseVent" at={plancher} yaw={yaw} bord={[0.4, 0.4]} />
<Castor f={f} action="caisseSerein" at={plancher} yaw={yaw} variante="geronimo" />
// L08 : trois essais
<Castor f={l} action="sortCaisse" niveau={2} at={plancher} yaw={yaw} variante="geronimo" />
```

## Banc d'essai et images de contrôle

`ParachuteTestCastor` (`src/blocs/parachute/tests/TestCastor.tsx`, 300 images) : 0-24 `caisseVent`, 24-48 `caisseSerein`, 48-72 `surchauffe`, 72-150 `sortCaisse` niveaux 1, 2, 3, 150-272 `retourCaisse`, 272-300 `fier` + `file`. Une action seule : `--props='{"essai":"surchauffe","variante":"geronimo","niveau":2,"vue":"face"}'` (`vue` : face, trois, large, cote). La caisse y est un bouche-trou en planches (`CaisseTest`) aux cotes de `ASSISE_CAISSE`.

Images dans `out/blocs/parachute/castor/` : `final_*.png`, `planche_final_a…d.png`, `planche_retour_v4.png`, `planche_debut_fin_v4.png`, `test_v4.mp4` (la séquence et ses deux planches datent d'avant les dernières retouches : queue enroulée et pivot redressé dans la caisse ; les `final_*.png` sont à jour).

## Non-régression

`BarrageLong`, images 20 et 1000, avant et après les ajouts (`avant_barrage_*.png`, `apres_barrage_*.png`) : écart maximal de 1 niveau, sur 464 et 2 pixels ; deux rendus du même code diffèrent déjà de 1 niveau sur 362 pixels (image 20). Aucune différence au-delà du bruit.

## Limites

- **Queue trichée** dans `surchauffe` (attachée dans le dos, étirée 1,55 fois) : filmer de face ou de trois quarts avant, jamais de dos ni de profil strict.
- **Parois traversées** : pendant le saut et le pivot de `retourCaisse` (entre `dedans` et `assis`), la tête ou la croupe peuvent frôler une paroi haute pendant 3 ou 4 images ; avec une caisse ouverte à plat (comme une valise) le problème ne se pose pas. `sortCaisse` niveau 3 saute bas (0,36) : il passe un bord de 0,45 de justesse, pas un bord plus haut.
- Les bras croisés sont deux avant-bras rigides : lisibles de face et de trois quarts, pas de dos.
- `regard` / `cible` sur une action assise font tourner la tête autour de la verticale (champ `teteYaw` de la pose) ; sur les anciennes actions, comportement d'origine.
- Les gouttes, étoiles et nuages d'haleine sont dans le repère du castor : si la caisse tourne vite sur elle-même, ils tournent avec.
- Les joues qui battent (`caisseVent`) sont deux volets sur les côtés de la tête : très lisibles de face et de trois quarts, moins de profil.
- Visage de 16 × 12 pixels : au-delà d'un plan moyen (castor à moins de 15 % de la largeur), les trois niveaux de blasé se distinguent surtout par la posture (tangage et étoiles, immobile, avachi).
- `geronimo` : les moustaches traversent les bras croisés en très gros plan.
- `file` reprend le moteur de `porteBranche` : pas de virage, ligne droite le long de +Z local.
