# Notice « garde » — le garde de 1948, l'habitant, leurs actions, le chapeau qui s'envole

Extension de l'humain en blocs pour la vidéo 3 « les castors parachutés ». Rien d'existant n'a été renommé ni supprimé ; tout ce qui est nouveau est facultatif. Les tenues et actions des vidéos 1 et 2 se rendent comme avant (voir « Contrôle »).

## Fichiers
- `src/blocs/persos/Humain.tsx` : composant `Humain` (nouvelles props), `ChapeauGarde`, réexports
- `src/blocs/persos/humain/garde.ts` : les 7 actions, leurs constantes, `volChapeau`
- `src/blocs/persos/humain/textures.ts` : tenues `garde` et `habitant`, expressions et bouche ajoutées, feutre, casquette
- `src/blocs/persos/humain/ouvrier.ts` : type `ActionGarde`, options `allure` et `tasY`, `enregistreActions` (les actions de `garde.ts` s'y inscrivent : `sequence`, `repereHumain`, `deplacementHumain` les connaissent)
- `src/blocs/parachute/tests/TestGarde.tsx` : composition `ParachuteTestGarde` (300 images)

Import : `import { Humain, ChapeauGarde, ouverturePorte, avanceCourt, … } from '../../persos/Humain'` (depuis `chapitres/cn/` : `'../../../persos/Humain'`). Toujours importer depuis `Humain.tsx` : c'est lui qui charge les actions du garde.

## 1. Les tenues
`<Humain tenue="garde" … />` : garde du service de la faune de l'Idaho, 1948. Jeune, blond-roux, yeux bleus, taches de rousseur ; chemise kaki à deux poches, cravate vert sombre, insigne doré sur le cœur, ceinturon à boucle, pantalon vert sombre rentré dans des bottes de cuir fauve lacées ; feutre à larges bords (bord de 1,06, ruban sombre, insigne doré devant) porté un peu en arrière. Aucune arme.

`<Humain tenue="habitant" … />` : civil des années 1940 pour L03. Plus âgé, cheveux et grosse moustache gris ; chemise écrue aux manches roulées, bretelles lie-de-vin, pantalon de laine brun, casquette plate en tweed.

Hauteur 1,9 (taille 1), pivot au sol, regarde +Z à yaw 0, **+X = sa main GAUCHE**. Toutes les anciennes actions marchent avec ces tenues (`idle`, `surpris`, `victoire`, `marche`, `patauge`…).

Props communes (rappel) : `f` (image LOCALE), `action` ou `sequence`, `at`, `yaw` (degrés), `taille`, `graine`, `regard?: [x, y]`, `expr?`, `bouche?`, `parle?`, `effets?: boolean` (false = sans poussière, gouttes ni bouts de toile).

Props ajoutées à `Humain` :
| prop | effet |
|---|---|
| `chapeau?: boolean` | `false` = tête nue (garde et habitant). Défaut : coiffé |
| `chapeauEnvol?: number` | garde : image (de l'horloge `f`) où le feutre s'envole. Il frémit 8 images avant, quitte la tête, monte, culbute, redescend en feuille morte en tournoyant et RESTE posé au sol là où il est tombé, pendant que le garde continue. Marche avec n'importe quelle action ou `sequence` |
| `chapeauDerive?: V3` | déplacement horizontal total du chapeau envolé, repère du personnage. Défaut `[0.35, 0, -0.6]` (en arrière, sur sa gauche) |
| `chapeauSol?: number` | hauteur où il se pose, par rapport à `at`. Défaut 0 |
| `allure?: number` | `court`, `approche` : multiplie la vitesse d'avance |
| `tasY?: number` | `enseveli` : hauteur du dessus du tas là où il se tient |

Expressions ajoutées (`expr`) : `'inquiet'` (sourcils en accent circonflexe), `'panique'` (yeux énormes, bouche qui crie), `'penaud'` (sourcils inquiets, rougit, petite bouche pincée), `'idee'` (yeux écarquillés, sourcils hauts, grand sourire). Bouche ajoutée : `'ondule'` (sourire de travers, mal assuré). Elles marchent pour toutes les tenues. Pour le garde « un peu dépassé » au repos : `expr="inquiet"`.

## 2. Les actions (`action=…`), en images LOCALES
| action | ce qu'il fait | instants réglables (`cles`) | constantes et fonctions |
|---|---|---|---|
| `'court'` | L05. Élan de dessin animé (il se ramasse en arrière, un genou levé), les jambes patinent 5 images en soulevant de la poussière, puis il jaillit en s'étirant : buste penché, bras qui moulinent en grands cercles opposés, bouche qui crie, gouttes de sueur, poussière à chaque foulée, chapeau rabattu en arrière qui retombe un temps après lui. **Il AVANCE le long de +Z** | `COURT_CLES = { depart: 10 }` (0 = il court déjà) | `COURT_PAS` = 6 images, `COURT_LONGUEUR` = 0,5, `COURT_VITESSE` ≈ 0,083 bloc/image (2,5 blocs/s) ; `avanceCourt(f, { cles?, allure? })` ; `fouleesCourt(f, opts?, depuis?)` → `{ f, cote }[]` (sons de pas) |
| `'ouvrePorte'` | L06. Insouciant, tend la main (`cote`, défaut −1 = sa droite), prend un petit élan, pousse la porte (épaule en avant), lâche, lève la tête de 37° (le chapeau bascule), bouche en O, puis se fige, tremble, bras qui se lèvent | `OUVRE_CLES = { main: 8, pousse: 18, leve: 36 }` ; il se fige à `leve + 14` | `OUVRE_DUREE` = 70 ; `poigneePorte(cote)` = `[cote × 0,16, 0,98, 0,52]` (ou `cible`) ; **`ouverturePorte(f, cles?)`** : 0 → 1 avec rebond, pour le battant du décor ; repère `poignee` |
| `'enseveli'` | L06. Il rentre la tête, bras au-dessus, se tasse (anticipation), disparaît SOUS le tas ; à `sort` la tête jaillit (étirée, bouts de toile qui volent), il est sonné (yeux mi-clos qui roulent, tête qui tourne), le chapeau lui retombe dessus en tournoyant 13 images plus tard (la tête s'écrase, il reste de travers), il cherche à gauche et à droite. Avec `idee` : il ferme les yeux, puis yeux écarquillés, il se hisse de 0,2 et le bras (`cote`) jaillit du tas, doigt levé, il parle | `ENSEVELI_CLES = { choc: 12, sort: 40, idee: 100000 }` (pas d'idée par défaut) ; `tourne` = lacet de la tête à l'idée | `ENSEVELI_TAS_Y` = 0,8, `ENSEVELI_CHAPEAU` = 13 ; repères `tete`, **`ampoule`** (0,7 au-dessus de la tête) |
| `'idee'` | Debout : il réfléchit (main `cote` au menton qui tapote, autre bras replié, regard en l'air, pied qui bat), ferme les yeux, se ramasse, « ding » : petit bond (écrasé 13 %, étiré 17 %), doigt levé, poing sur la hanche, yeux écarquillés puis étoilés, il parle ; le chapeau décolle et retombe en rebondissant ; poussière à la réception | `IDEE_CLES = { ding: 18 }` ; `tourne` = lacet de la tête vers la caméra après le ding ; `cote` = main du doigt (défaut −1 ; la mettre côté caméra) | `IDEE_DUREE` = 60 ; repères `tete`, **`ampoule`** |
| `'approche'` | L09. Accroupi (buste penché de 29°), à pas de loup sur la pointe des pieds, genoux hauts, mains tendues qui remuent en décalé, langue tirée, regard vers le bas. **Il AVANCE le long de +Z** | `APPROCHE_CLES = { arret: 100000 }` : image où il s'immobilise (freinage doux, sur un nombre entier de pas) | `APPROCHE_PAS` = 15, `APPROCHE_LONGUEUR` = 0,24, `APPROCHE_VITESSE` = 0,016 bloc/image ; `avanceApproche(f, { cles?, allure? })` ; `ATTRAPE_CIBLE` = `[0, 0,5, 0,74]` (ou `cible`) : où se tient l'animal, dans SON repère ; repères `mains`, `cible` |
| `'mainsVides'` | L09. Part de la pose de l'approche : il écarte les bras (anticipation), plonge, les mains claquent sur rien (petit « pof »), sourire ravi les yeux fermés, puis il regarde ses mains (double clignement), lève la tête et cherche du côté `tourne`, bouche en O, et reste là : mains toujours tendues qui retombent un peu, tête penchée, rouge, soupir, un dernier petit geste des mains pour rien | `VIDES_CLES = { saisit: 8, vide: 22, cherche: 36, penaud: 50 }` ; `tourne` (défaut 35 ; > 0 = vers sa gauche) = où est parti l'animal | `VIDES_DUREE` = 100 (il reste vivant au-delà : respiration, clignements, tête qui dodeline) |
| `'pataugeAffole'` | L03, l'habitant. Les jambes, les gerbes et les ronds dans l'eau de `patauge`, mais bras au ciel qui s'agitent, tête qui va d'un côté à l'autre, bouche qui crie. **Il AVANCE** comme `patauge` | — | `PATAUGE_VITESSE`, `PATAUGE_EAU_Y` = 0,45 (surface de l'eau au-dessus de son pivot : `at.y = surface − 0,45`), `PATAUGE_PLOUFS` |

`ACTIONS_GARDE` : la liste des 7 noms. Toutes ces actions s'enchaînent avec `sequence` (fondu de 8 images par défaut, avances cumulées), comme celles de l'ouvrier.

### Le chapeau
- Sur la tête, il suit chaque action avec un temps de retard (rebonds, bascule).
- `chapeauEnvol` (voir plus haut) : pour L05, par exemple `chapeauEnvol={motDe('L05', 'paniquaient') - SHOTS.S05.from + 12}`.
- **`volChapeau(age, depart: V3, { sol?, derive? })`** → `{ p: V3, r: V3 (degrés, YXZ), pose: boolean, atterrit: number }` : la trajectoire seule, pour un chapeau qu'on pilote soi-même. Depuis une tête à 1,9 il touche le sol après environ 50 images.
- **`<ChapeauGarde at rot taille />`** : le feutre seul (origine = centre du dessous du bord, +Z = l'insigne). `CHAPEAU_GARDE = { bord: 1.06, hauteur: 0.33 }`.

## 3. Exemples
```tsx
// L05 : il poursuit la mule, le chapeau s'envole
<Humain f={l} action="court" tenue="garde" graine="elmo" at={[x, sol, z0]} yaw={cap} cles={{ depart: tDepart }} chapeauEnvol={tDepart + 16} />
// sa position : z0 + avanceCourt(l, { cles: { depart: tDepart } }) le long de son +Z

// L06 : la porte, le tas, la tête qui ressort, l'idée (une seule horloge l)
const suite: Etape[] = [
  { de: 0, action: 'ouvrePorte', cote: 1, cles: { main: 6, pousse: 14, leve: 26 } },
  { de: 38, action: 'enseveli', cles: { choc: 8, sort: 26, idee: tIdee - 38 }, fondu: 4, tasY: 0.8, tourne: 20 },
];
<Hangar ouverture={ouverturePorte(l, suite[0].cles)} … />        // le battant du décor
<Humain f={l} sequence={suite} tenue="garde" graine="elmo" at={P} />
const lampe = repereHumain('ampoule', { f: l, sequence: suite, at: P, graine: 'elmo' });   // V3 monde, où poser l'Ampoule

// L09 : il s'approche, les mains se referment sur le vide, il reste penaud
const suite9: Etape[] = [
  { de: 0, action: 'approche', cles: { arret: tArret } },
  { de: tArret, action: 'mainsVides', fondu: 4, tourne: 40, cles: { saisit: 6, vide: 15, cherche: 25, penaud: 33 } },
];
<Humain f={l} sequence={suite9} tenue="garde" graine="elmo" at={P} yaw={versGeronimo} />
// Geronimo doit se trouver à ATTRAPE_CIBLE devant le point d'arrêt : P + avanceApproche(tArret, { cles: { arret: tArret } }) + 0,74 le long de son +Z

// L03 : l'habitant inondé
<Humain f={l} action="pataugeAffole" tenue="habitant" graine="voisin" at={[x, niveauEau - PATAUGE_EAU_Y, z]} yaw={cap} />
```
Garder la même `graine` (`'elmo'` dans le test) d'un plan à l'autre : mêmes clignements et mêmes tics.

## 4. Régler la mise en scène
- **Enseveli** : le tas doit recouvrir le garde 5 images après `choc` et le rester ; il est alors accroupi sous `tasY` (0,8 par défaut) et sa tête dépasse entièrement à `sort`. Pour un tas plus haut, donner `tasY` (jusqu'à 1,26 il plie les jambes ; au-delà il est rehaussé d'autant). Le tas lui-même, l'ampoule et la porte ne sont PAS dessinés par l'action.
- **Porte** : la main se pose à `poigneePorte(cote)` : planter le battant à environ z = 0,75 devant lui. `ouverturePorte` donne l'angle (0 → 1). Mettre la charnière du côté opposé à la caméra, sinon le battant le cache.
- **Course** : de face on lit surtout les bras et le visage ; de trois quarts ou de profil on lit les jambes. `allure` jusqu'à 1,5 sans que les pieds décrochent.
- **Approche** : filmer de trois quarts face, caméra basse : on voit le visage sous le bord du chapeau et les mains.
- Le visage du garde est clair : en plein soleil d'été (`ETE`) la peau tire vers le blanc, c'est mieux à l'heure dorée.

## 5. Images de contrôle (`out/blocs/parachute/garde/`)
- `c1/planche_0…2.jpg` : première passe, les 300 images du banc d'essai (60 vignettes).
- `c2/s1.jpg` (portrait, course), `c2/s2.jpg` (porte, tas, tête qui ressort, chapeau, idée), `c2/s3.jpg` (idée debout, approche, mains vides) : deuxième passe.
- `c3/` : troisième passe (profils de la course et de l'approche, les deux tenues, l'habitant), `final/` : dernier état, `final/planche_*.jpg` et `final/test.mp4`.
- `avant/` et `apres/` : non-régression des vidéos 1 et 2 (`BarrageTestHumain` 20, 110, 200 ; `PyramideTestOuvrier` 10, 120, 256).
- Une action seule sur 300 images : `--props` avec `{"essai":"court"}` (`court`, `ouvrePorte`, `enseveli`, `idee`, `approche`, `mainsVides`, `pataugeAffole`, `portrait`, `tenues`), plus `"vue":"face"|"profil"|"proche"|"dos"`, `"tenue"`, `"expr"`, `"cam":[px,py,pz,cx,cy,cz,focale]`. Sous PowerShell ou Git Bash, écrire les props dans un fichier .json et passer son chemin.

## 6. Limites connues
- Bras courts, grosse tête : le doigt levé de `idee` arrive à hauteur du haut de la tête, pas au-dessus ; le bras est écarté de 30° pour qu'il se détache. L'ampoule (repère `ampoule`) fait le reste.
- Jambes courtes : la foulée de `court` fait 0,5 bloc ; pour suivre une mule qui détale, augmenter `allure` ou le laisser se faire distancer (c'est le gag).
- `chapeauEnvol` : le point de départ est recalculé depuis la pose à cette image ; le chapeau ignore `pente` et retombe sur un sol plat (`chapeauSol`). Il ne revient pas : au plan suivant, le garde est de nouveau coiffé si on ne met pas `chapeau={false}`.
- `enseveli` : entre `choc + 5` et `sort − 2` le corps descend sous le sol (0,78) ; il faut un tas opaque autour de lui, sinon on le voit s'enfoncer. Les bras restent sous le tas (sauf le bras de l'idée).
- `mainsVides` suppose qu'il vient de `approche` (pieds décalés d'un pas, accroupi) ; seul, il démarre dans cette pose.
- `ouvrePorte` ne fait pas de pas en avant : il reste sur le seuil (c'est là que le tas le recouvre).
- `pataugeAffole` : mêmes jambes que `patauge` ; dans une eau très transparente vue de haut, on voit ses jambes sous la surface.
- Les mains n'ont pas de doigts articulés : « mains ouvertes » et « mains fermées » se jouent par l'écart entre les deux mains.
- L'habitant n'a que cette action propre ; sa moustache cache le haut des bouches ouvertes.
