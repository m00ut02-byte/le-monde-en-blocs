# Notice « rue-chicago » : la rue boueuse de 1860, la maison sur rondins, la pancarte « PAS DE FOND » (vidéo 8)

Fichiers : `src/blocs/chicago/decors/Rue.tsx`, `decors/MaisonBois.tsx`, `decors/rue/` (`commun.ts` peaux et collecteur, `facades.ts` lots et façades, `boue.ts` champ de hauteurs, flaques, semis, trottoirs, `elements.tsx` réverbère, brume, drapeau, charrette), `src/blocs/chicago/objets/Pancarte.tsx`. Banc : `ChicagoTestVille` (8 vues de 36 images ; props `{ vue, cam, avance, porte, enfoncement, eclaboussure }`). Planche : `out/blocs/chicago/rue/planche.png` ; images fixes groupées : `node out/blocs/chicago/rue/stills.mjs <dossier> <images…>`.
Réutilise : mailleur `champ` / `Tampon` et atlas de l'Arizona (boue), `boites` du tunnel, `texBois` / `matBois` de l'Ouest, `PlaqueTexte` de la foire, eau du kit (`worldMaterials().water`).

## Emploi
```tsx
import { RueBoueuse, MaisonBois, reperesMaison, REPERES_RUE as RR, LOOK_RUE_JOUR, LOOK_MIASME, LOOK_APRES_MIDI } from '../decors/index';
import { Pancarte } from '../objets/index';
const cam = RR.cameras.s03;
<Stage width={1080} height={1920} cam={cam} look={LOOK_RUE_JOUR} frame={f} {...RR.ombres(cam)}>
  <RueBoueuse f={f} />                                   {/* S04 : malade={1} allume={1} + LOOK_MIASME */}
  <Mule … at={RR.s03.mule.at} yaw={RR.s03.mule.yaw} />   {/* pivot 0,9 sous la boue */}
  <Pancarte at={[x, RR.hauteur(x, z), z]} lacet={RR.s03.pancarte.lacet} enfoncement={e} eclaboussure={s} />
</Stage>
// hôtel : <RueBoueuse emplacement={[-10, 10]} /> (les façades voisines comblent jusqu'à ±10) ; îlot : emplacement (±26)
```

## `RueBoueuse { f?, emplacement?, malade?, allume?, lumieresX?, charrette?, bourrelets? }`
- Cotes du contrat : boue y ≈ 0 (relief −0,19…+0,22, quantifié au 1/16) de z = 2 à 14 ; trottoir nord z 0…2 dessus 0,25 ; façades nord sur z = 0 ; trottoir sud z 14…16, façades sud sur z = 16 (|x| > 22) ; **place** boueuse au sud de l'emplacement, |x| < 22, z 14…48 (façades du fond sur z = 48) : c'est là que vont les caméras de S01, S06, S09, S10. Décor de x = −112 à 112. Sol lointain uni à y = −0,6 partout (emplacement compris).
- `emplacement` : `true` = x −26…26, z −18…0 vide ; `[x0, x1]` = vide de x0 à x1 seulement (bornes de lots : ±3,5, ±10, ±18, ±26). Le trottoir et la chaussée restent devant. Pas de réverbère à |x| < 7.
- `malade` 0…1 (S04) : flaques qui montent (y = −0,09 + 0,12 × malade) et se couvrent de lentilles vert-de-gris (> 0,3), brume basse jaune-verte (voiles autour de `lumieresX`), volets clos sur 3 fenêtres sur 4 (> 0,5), drapeau jaune (`RR.s04.drapeau`, > 0,3). Rester à 0 ou 1 (en fondu, l'eau traverse un instant des paliers du relief).
- `allume` 0…1 : réverbères (vraies lampes à ±26 de `lumieresX`, défaut 44) et vitres qui s'allument (émissif chaud). La couleur des flaques vient de `look.eau` (réglée dans les trois looks).
- `bourrelets` (défaut `BOURRELETS_DEFAUT` : la mule et la roue de S03) : creux bordé de boue repoussée `{ x, z, rx, rz, yaw }` ; un nouveau jeu reconstruit le maillage UNE fois (cache par valeur).

## `REPERES_RUE`
`ySol`, `yTrottoir`, `hauteur(x, z)`, `rue`, `place`, `emplacement`, `ornieres`, `flaques`, `lampes`, `scene` (44), `s03 { mule {at [44,2, −0,9, 8,6], yaw −25}, charrette {at, yaw, penche 11, enfonce 0,22}, pancarte {at, lacet}, planteur {at, yaw} }`, `s04 { passant, drapeau }`, `s06 { maison { at [−5, 0, 8], avance [0, 4] } }`, `looks`, `ombres(cam)`.

| Caméra | pos → cible, focale | Cadre |
|---|---|---|
| `s03` | [44,9, 2, 15,3] → [44,4, 0,85, 9,2], 54 | mule et pancarte dans le cadre, planteur au bord droit (vérifié) |
| `s03Large` | [48,5, 2,6, 15,2] → [43,5, 1,6, 6,5], 52 | mule, pancarte, planteur, charrette, façades (vérifié) |
| `s04` | [37,2, 1,6, 12,6] → [47,5, 2,1, 4], 52 | enfilade vers l'est, flaques vertes, brume, fenêtres, drapeau |
| `s06` | [1,2, 2,8, 25] → [−0,6, 2,3, 8], 50 | la maison qui roule vue de la place |
| `s01`, `s09`, `s10`, `contrechamp` | voir `Rue.tsx` | autour de l'emplacement, vue vers le nord ; contrechamp vers le sud |

## Looks
`LOOK_RUE_JOUR` (couvert terne, soleil voilé SE), `LOOK_MIASME` (crépuscule jaune-vert, soleil à 4°), `LOOK_APRES_MIDI` (soleil SO à 19°, chaud). Façades nord éclairées par le sud.

## `MaisonBois { at?, avance?, porte?, lampe?, f?, corde? }` et repères
- Cotes du contrat : 8 × 6, plancher 0,6, 4 rondins Ø 0,4 selon Z, deux étages de clin jaune pâle, toit à faîte le long de X, grande fenêtre sud (x −1,6…1,6, y 1,25…2,95) sur une pièce éclairée (lampe suspendue = vraie lampe, papier peint, buffet, table nappée, 3 chaises).
- **Rondins** : ils roulent sans glisser sous la maison ET sur la boue : centre à `avance / 2`, angle `avance / 0,4` (le contrat écrit `avance / 0,2`, qui ferait glisser la maison sur eux). Le rondin arrière sort à `avance` = 1,3 (`MAISON.sortieRondin`) et reste couché. `porte` 0…1 : tiré au sud, levé à 0,95 en tournant, porté le long de la façade sud (z = 3,55), reposé devant (+4,45). Après `porte` = 1 il suit la maison : finir le plan.
- `reperesMaison(avance, porte, at)` : `places { pere, mere, enfant }` (pied de chaise sur le plancher, regard +Z), `assiseY` (1,06), `tableY` (1,35), `fenetre` (centre), `attelage` (avant +X, y 0,5), `mule { at, yaw 90 }` (corde et palonnier dessinés jusqu'à elle), `rondins`, `porteurs` (2 × `{ at, yaw 90, marche, epaule }`, null hors portage). `REPERES_MAISON` = cotes + `places` + `attelage`.

## `Pancarte { at?, lacet?, enfoncement?, eclaboussure?, penche?, texte? }`
Trois planches chaulées clouées, « PAS DE / FOND » brun-noir (lettres ≈ 0,22 m), piquet de 2,25. `at` = point d'entrée dans la boue (prendre `RR.hauteur`) ; `enfoncement` 1 = 0,7 sous la boue, panneau centré à 1,2. `eclaboussure` 0…1 : mottes en cloche qui retombent en taches à 0,5, couronne, vibration du panneau (défaut : suit l'enfoncement). `prisesPancarte(e)` : mains du planteur. `Eclaboussure { s, at }` réutilisable.

## Limites connues
- Vérifié sur images fixes seulement, sans les vrais personnages de 1860 (témoins `curieux`, mule `repos`).
- Fond de l'emplacement vide : avec `true` et un hôtel de ±10, on voit les murs mitoyens nus à ±26 et le sol à −0,6 : préférer `[-10, 10]`.
- Toits et clochers de l'arrière-plan en pavés simples (lointain seulement). La place est grande et assez nue loin de la caméra.
- Boue : bosses larges (relief au 1/32), deux ornières le long de X (`ORNIERES` = [7,2 ; 8,8]) ; champ figé (la mule ne la déforme pas, d'où les bourrelets).
- Le rondin porté passe devant le bas de la grande fenêtre : caméra un peu haute (s06 à y 2,8) pour garder les visages de la famille au-dessus des porteurs.
