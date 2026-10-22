# Notice « convoi » (l'équipe de halage complète) — version contrôlée, remplace les précédentes

État : CONTRÔLÉ ET CORRIGÉ. `npx tsc --noEmit -p .` : aucun message. Aucun export renommé ni supprimé ; tout ce qui est nouveau est facultatif. Six plans du storyboard (S01, S02, S07, S09, S10, S11) sont montés dans la composition de test avec `timing.ts` (`SHOTS`, `motDe`), les vrais décors et les caméras des agents décor : ce sont des modèles à recopier.

## Fichiers
- `C:/Users/Shadow/Documents/Projet video animation/src/blocs/pyramide/objets/Convoi.tsx` : composant `Convoi`, réexport de toute l'API
- `src/blocs/pyramide/objets/convoi/plan.ts` : plan (trajet, à-coups, place de chacun), état à une image, repères
- `src/blocs/pyramide/objets/convoi/SilhouetteHaleur.tsx` : silhouette de haleur à deux jambes (textures de l'agent ouvrier)
- `src/blocs/pyramide/tests/TestConvoi.tsx` : composition `PyramideTestConvoi` (banc d'essai de 300 images + les six plans)

Import (`objets/index.ts` ne réexporte PAS le convoi) :
```ts
import { Convoi, aCoupsConvoi, reperesConvoi, instantsConvoi } from '../objets/Convoi';   // '../../objets/Convoi' depuis chapitres/cn/
import type { OptionsConvoi, IdHaleur, ReperesConvoi, InstantsConvoi, PoseConvoi } from '../objets/Convoi';
```

## Ce que dessine `<Convoi>`
Un traîneau (chargé ou vide), ses DEUX cordes tendues, deux files de haleurs en quinconce (détaillés = `Humain`, les autres = silhouettes à deux jambes), deux hommes au levier en option, la poussière des patins. À poser dans un `<Stage>`, en coordonnées MONDE.
- Tout le monde tire par à-coups, ensemble, chacun décalé de 0 à 6 images (vague de la tête de file vers le traîneau) ; chaque silhouette a son allure (plus ou moins penchée, la tête qui traîne à droite ou à gauche entre deux à-coups, visage relevé pendant l'effort).
- Le traîneau avance d'un cran par à-coup (une image après la corde), pique du nez, se dandine ; poussière aux talons et aux pointes des patins, voile.
- Les pieds ne patinent pas : une seule loi (`avanceCorde`) déplace hommes, corde et traîneau ; les silhouettes font un vrai pas après chaque à-coup.
- Les cordes passent par les mains (droite qui avance avec l'équipe), coude au premier haleur (attache à 0,27 du sol, mains à 0,8).
- Pente : tout le convoi vit dans un repère incliné ; les hommes sont redressés à la verticale autour de leurs mains.

## API

### `<Convoi f {...options} />` — `PropsConvoi = OptionsConvoi & { f: number }`
`f` = image de l'horloge du convoi : image GLOBALE (à-coups donnés par `motDe(...)`) ou locale ; `f`, `aCoups`, `premier`, `arret`, `degage`, `lache`, `pose.impact` et les `de` de `sequences` doivent être dans la même. Unités monde (blocs), angles en degrés.

| Option | Type | Défaut | Rôle |
|---|---|---|---|
| `de` | `V3` | obligatoire | départ du segment : point AU SOL sous le centre du traîneau |
| `vers` | `V3` | obligatoire | arrivée du segment : donne le cap et la pente (y différent = pente) |
| `ancre` | `'depart' \| 'arrivee' \| 'tete'` | `'depart'` | `'depart'` : traîneau sur `de` avant le premier à-coup. `'arrivee'` : traîneau EXACTEMENT sur `vers` après le dernier à-coup (arrêt pile devant un logement). **NOUVEAU `'tete'`** : c'est l'HOMME DE TÊTE qui s'arrête à `margeTete` de `vers` (l'équipe marche vers un mur) |
| `margeTete` | `number` | 0,9 | NOUVEAU. Avec `ancre: 'tete'` : distance entre l'homme de tête et `vers` à l'arrêt |
| `aCoups` | `number[]` | — | à-coups imposés (images). Absent = cadence automatique |
| `premier`, `periode`, `nombre` | `number` | 12, 36, jusqu'à `vers` | cadence automatique |
| `arret` | `number` | — | plus aucun à-coup à partir de cette image |
| `pas` | `number` | 0,22 | avance par à-coup (testé jusqu'à 0,34) |
| `haleurs` | `number` pair | 8 | 12 en pente |
| `detailles` | `IdHaleur[] \| 'tous' \| 'aucun'` | `['G0','D0','G1','D1']` | haleurs détaillés ; les autres sont des silhouettes |
| `meneur` | `IdHaleur \| false` | `false` | lance le « ho… hisse » (bouche en O de −11 à −1, cri de −1 à +9) ; toujours détaillé, sans retard |
| `sequences` | `{ [id: string]: Etape[] }` | — | **NOUVEAU.** Suite d'actions PROPRE à un haleur (il devient détaillé) : étapes ajoutées après son `tireCorde`, `de` sur l'horloge du convoi, `cles` et `instants` en images locales de l'étape. `cote` = côté de sa corde par défaut ; une étape `'tireCorde'` sans `instants` reprend les à-coups du convoi. Il reste à sa place dans la file. C'est le S10 : il boit, se tourne vers la caméra, reprend la corde |
| `caches` | `string[]` | — | **NOUVEAU.** Hommes NON dessinés (`'D0'`, `'L1'`…) : le chapitre dessine le sien d'après `reperesConvoi(f, o).haleurs[id]` ; la corde garde sa place |
| `corde` | `'exterieur' \| 'interieur'` | `'exterieur'` | côté de la corde par rapport à sa file. Extérieur : cordes à ±0,72 de l'axe (se lisent de profil). Intérieur : ±0,18 |
| `ecartFiles`, `espacement`, `quinconce`, `premierHaleur` | `number` | 0,9 ; 1,3 ; 0,65 ; 2,3 | écart entre les files (1,5 pour un plan de face), entre deux hommes d'une file, avance de la file D, distance du traîneau au premier haleur |
| `decalage` | `number` | 2 (1,2 au-delà de 4 par file) | images de retard de posture entre deux rangs (plafonné à 6 par homme) |
| `graine` | `string` | `'convoi'` | UNE GRAINE PAR CONVOI ; même graine = mêmes hommes d'un plan à l'autre (S09 → S10 → S11 : `'notre'`) |
| `contreJour` | 0 à 1 | 0 | assombrit les SILHOUETTES (pas les détaillés) |
| `charge` | `false \| 'calcaire' \| 'clair' \| 'moyen' \| 'notre'` | `'calcaire'` | bloc sur le traîneau ; `'notre'` = « notre bloc » |
| `arrime`, `celluleBloc`, `teinteBloc` | | | transmis au `Traineau` et à la pose |
| `dechargeA` | `number` | — | image à partir de laquelle le traîneau est vide (bloc dessiné par le chapitre) ; inutile avec `pose` |
| `pose` | `PoseConvoi` | — | LA POSE INTÉGRÉE, voir plus bas |
| `leviers` | `false \| 'arriere' \| 'gauche' \| 'droite'` | `false` (`'arriere'` avec une `pose`) | deux hommes au levier : ils pèsent 5 images avant chaque à-coup, suivent le traîneau, donnent les poussées de la pose |
| `leviersDetailles` | `0 \| 1 \| 2` | 1 | hommes au levier détaillés (`L0` puis `L1`) |
| `degage` | `number` | — | image où l'équipe repart avec le traîneau, en marche continue (0,0323 bloc/image), dans le même sens ; les hommes au levier restent |
| `lache` | `number` | — | image où l'équipe lâche la corde, mains sur les hanches, lève la tête (S11) ; la corde tombe au sol. Têtes levées 26 à 32 images plus tard |
| `regardLache` | `number` | 0 | lacet des têtes levées (> 0 = vers leur gauche, −70 = vers une pyramide à leur droite), ± 13° par homme |
| `poussiere` | `number` | 1 | 0 = aucune |
| `loin` | `boolean` | `false` | convoi LOINTAIN : corde en gros maillons, ni voile ni poussière sous les pieds (avec `detailles: 'aucun'`) |
| `epaisseurCorde` | `number` | 0,075 (0,1 en `loin`) | NOUVEAU. 0,1 à 0,12 pour un plan sur les mains ou de face |
| `boutLibre` | `number` | 0,24 | NOUVEAU. Longueur du bout de corde devant les mains de l'homme de tête ; 0,7 pour un plan sur ses mains (il pend alors devant son pagne) |

**Identifiants** : file `G` (à GAUCHE de l'équipe qui avance) ou `D`, puis le rang : **0 = tête de file** (loin du traîneau), `haleurs/2 − 1` = le plus près du traîneau. 8 haleurs : `G0…G3`, `D0…D3` ; 12 : jusqu'à `G5`, `D5`. **`D0` est l'homme le plus en avant.** Leviers : `L0`, `L1`.

**Encombrement** (depuis le centre du traîneau, dans l'axe) : hommes au levier à −2,3 ; haleurs de +2,3 à +6,85 (8 haleurs) ou +9,45 (12) ; bout des cordes 0,55 plus loin. **Un convoi de 8 fait 9,7 de long** et tient dans un couloir de ±1 (`REPERES_ASSISE.couloir`).

**`pose: PoseConvoi`** = options de `poseBloc` SANS `depart` ni `lacet` (`logement: V3` monde, `impact: number`, `poussees?: 1 | 2`, `duree?`, `anticipation?`, `bord?`, `bascule?`, `ecrasement?`, `taille?`) + `graine?`, `poussiere?`, `mortier?`, `voisins?`. Le convoi fait tout : bloc sur le traîneau jusqu'aux leviers, puis `PoseDuBloc` (même cellule, même lacet), recul et sursaut du traîneau, poussées des leviers. Le bloc posé RESTE dessiné par le convoi : garder le logement dans `vides` jusqu'à la coupe. À utiliser avec `ancre: 'arrivee'`, `vers = logement.arret`, convoi à plat.

### `aCoupsConvoi(o: OptionsConvoi): number[]`
Les à-coups RÉELLEMENT joués, triés. Sont retirés ceux dont l'élan (7 images) finirait après `degage`, après `lache`, ou après le DÉBUT DE LA GLISSE de la pose (`impact − duree`). MODIFIÉ : la limite était la morsure des leviers ; on gagne 7 images. Dernier à-coup possible : `impact − 25` à deux poussées, `impact − 19` à une seule (moins avec un `duree` plus court). À vérifier avec cette fonction : un à-coup trop tardif disparaît sans avertissement.

### `instantsConvoi(o): InstantsConvoi`
`{ aCoups, arrive (dernier à-coup + 7), pose: InstantsPose | null (leviers, debutGlisse, arretAuBord, secondePoussee, bascule, impact, finRebond), appuisLeviers: number[][] (l'homme s'abat sur sa poutre 4 images après), degage?, lache? }` : pour le son et les secousses de caméra.

### `reperesConvoi(f: number, o: OptionsConvoi): ReperesConvoi` — positions MONDE à l'image f
- `phase` : `'tire' | 'arret' | 'pose' | 'degage' | 'lache'`
- `avance`, `avanceLisse` (moyenne sur une période : caméra sans saccade), `direction: V3`, `cap`, `pente`
- `traineau: V3` (au sol), `rotationTraineau: V3`, `avantTraineau`, `arriereTraineau`, `attaches: { G, D }`
- `bloc`, `baseBloc`, `dessusBloc` : ils SUIVENT la pose intégrée jusque dans le logement (cadre de visée, étiquette)
- `teteDeFile` (au sol), `centre` et `centreLisse` (milieu du convoi à hauteur de buste), `longueur`
- `premier: IdHaleur` (le meneur, sinon l'homme le plus en avant), `mainsPremier: { avant, arriere, milieu }`, `visageMeneur: V3`
- `haleurs: Record<string, { pieds, mains, visage, detaille, cote, retard, graine, depart }>` : NOUVEAU `cote` (côté de sa corde, +1 = sa gauche), `retard`, `graine`, `depart` (son pivot avant tout à-coup : le `at` d'un `<Humain action="tireCorde" instants={aCoups}>` dessiné à sa place, lacet = `cap`)
- `leviers: { pieds, appui }[]`

### Exemple (S01, puis S10 avec la même équipe que S09 ; images GLOBALES)
```tsx
const L = REPERES_ASSISE.logementCentral, GLISSE = motDe('L01', 'posé'), I = GLISSE + 18;   // « toc » en fin de mot
const S01: OptionsConvoi = {
  de: L.approche, vers: L.arret, ancre: 'arrivee',
  aCoups: [-5, 28, motDe('L01', 'bloc')], pas: 0.34,          // il glisse déjà à l'image 0 ; dernier à-coup sur « bloc »
  detailles: ['G3', 'D3'], leviersDetailles: 1,               // les deux plus proches du bloc + un homme au levier
  celluleBloc: [30, 75, -58], pose: { logement: L.sol, impact: I },
  degage: I + 15, graine: 'equipe1', contreJour: 0.25,
};
<AssiseTravail cote="est" vides={[4]} /><Convoi f={f} {...S01} />
const cam = shake(camKeys(f, [[0, C.s01Image0], [I, C.s01Avant, E.inOut], [motDe('L01', 'toutes'), C.s01Avant], [SHOTS.S01.to, C.s01Recul, E.inOut]]), f, I, 0.085, 10, 8);
const cible = reperesConvoi(f, S01).bloc;                     // viseur, lune de Mondo ; sons : instantsConvoi(S01)

const S10: OptionsConvoi = { de: [-45.5, 0, 150], vers: [-45.5, 0, 126], aCoups: [motDe('L10', 'mobilis'), tFier + 34], meneur: 'D0',
  detailles: ['D0', 'G0', 'D1', 'G1'], ecartFiles: 1.5, boutLibre: 0.7, epaisseurCorde: 0.1, charge: 'notre', graine: 'notre',
  sequences: { D0: [{ de: tBoit, action: 'boit', cles: { prend: 10, boit: 16, finBoit: 29, essuie: 30, rend: 40 } },
                    { de: tFier, action: 'fierte', tourne: -50, cles: { tourne: 2, hoche: 12, reprend: 22 } }, { de: tFier + 26, action: 'tireCorde' }] } };
const r = reperesConvoi(f, S10), por = placePorteur({ at: reperesConvoi(tBoit + 20, S10).haleurs.D0.pieds, yaw: r.cap }, r.haleurs.D0.cote, 1);
```

## Les six plans vérifiés (code dans `TestConvoi.tsx` : `planS01` … `planS11`)
- **S01** : `ancre: 'arrivee'` + `pose` + `degage`. À-coup sur « bloc » (61), glisse sur « posé » (70), « toc » 88, dégagement 103. Trois autres convois `loin` sur la terrasse pour le recul. L'image 0 est celle du storyboard (`plans/S01_f000.png`).
- **S02** : trois convois sur les logements 0, 3, 6, `pose: { poussees: 1, duree: 10, anticipation: 5 }`, glisse sur « 10 », « jour », « jours » : « toc » 169, 184, 211. Le travelling de profil n'est PAS régulier : il est sur chaque logement à l'instant de son « toc » (voir « ce qui reste faible »).
- **S07** : `haleurs: 12`, `de`/`vers` sur `REPERES_PLATEAU.piste.hauteur(z)`, départ DÉJÀ sur la rampe (z ≤ 236,5), premier à-coup sur « rythme » ; trois convois `loin` sur la piste pour la révélation. Caméras `s07Fond` → `s07Fin` du plateau.
- **S09** : `detailles: 'tous'`, `meneur: 'D0'`, `ecartFiles: 1.5`, `boutLibre: 0.7`, `epaisseurCorde: 0.1`. Caméra : départ à 4 unités de `mainsPremier.milieu`, de trois quarts du côté de sa corde, puis recul vers `centreLisse` ; une lampe chaude près de la caméra pour les visages à contre-jour.
- **S10** : `sequences` (à-coup, il boit, fierté, il reprend la corde et le traîneau repart) ; porteur placé par `placePorteur` d'après les repères. Caméra accrochée à ses PIEDS (son visage bouge trop).
- **S11** : le convoi LONGE le pied sud (cap à l'ouest, z = pied + 1,4), `ancre: 'arrivee'`, `lache` 6 images avant « sait », `regardLache: -70`. Caméra `s11Pied` rapprochée à 6 unités du bloc.

## Images de contrôle (`C:/Users/Shadow/Documents/Projet video animation/out/blocs/pyramide/convoi/`)
- Banc d'essai : `convoi_test.mp4`, `convoi_planche.png` (une image sur six), `cles/f000 … f299.png` (A 0-109 : à plat, pose, dégagement ; B 110-159 : pente, 12 haleurs ; C 160-219 : trois convois ; D 220-299 : meneur, recul, corde lâchée).
- Image par image (24 images consécutives) : `acoup_image_par_image.png`, `pose_controle.png`, `degage_controle.png`, `pente_controle.png` (silhouettes au premier plan), `lache_controle.png`.
- Plans au vrai minutage : `plans/S01.mp4` … `plans/S11.mp4`, `plans/Sxx_planche.png`, et en pleine taille `plans/S01_f000.png`, `S01_f061_acoup_bloc.png`, `S01_f080_glisse.png`, `S01_f089_toc.png`, `S01_f112_degage.png`, `S01_f132_recul.png`, `S02_f169_toc1.png`, `S02_f185_toc2.png`, `S02_f211_toc3.png`, `S07_f694_rythme.png`, `S07_f746_revelation.png`, `S09_f900_mains.png`, `S09_f953_large.png`, `S10_f1004_acoup.png`, `S10_f1036_boit.png`, `S10_f1066_fierte.png`, `S11_f1109_arrivee.png`, `S11_f1153_tetes_levees.png`.
- `variante_caches_leviers_cote.png` : `caches: ['D3', 'L1']`, `leviers: 'droite'`, `corde: 'interieur'`.
- Contrôle : `controle/avant/` (état livré), `controle/iteration1/` (essais de caméra de S09 et S11 compris) ; `v1/` à `v4/` : itérations du premier agent.
- Rendre un plan : `npx remotion render src/index.ts PyramideTestConvoi x.mp4 --gl=angle --concurrency=2 --frames=0-92 --props=fichier.json` avec `{"plan":"S09"}` ; essai libre : `{"plan":"S09","cam":[px,py,pz,cx,cy,cz,focale],"options":{…}}` (plan S09) ou `{"scene":"A","cam":[…],"options":{…}}`.

**Temps de rendu** (1080×1920, `--gl=angle`, `--concurrency=2`) : trois convois à l'image (24 haleurs, 6 hommes au levier, 6 cordes, décor de l'assise) : **0,08 s par image** (60 images : 26 s, dont 21 s de préparation). Un plan de 80 à 135 images : 27 à 31 s. Le banc de 300 images : 42 à 70 s selon la charge de la machine.

## Limites connues
- Segment DROIT : pas de virage, pas de changement de pente ; le dégagement continue dans le même sens. `lache` l'emporte sur `degage`.
- `pose` : glisse horizontale et latérale, convoi à plat. Pendant le dernier élan, le bloc suit le traîneau mais pas son dandinement.
- `sequences` : pendant que l'homme boit, la corde reste à la hauteur de sa main (elle flotte contre sa hanche, peu visible) ; pas de `sequences` en pente.
- Haleur détaillé retardé : ses pieds ripent de quelques centimètres pendant l'élan (limite de `retard`, agent ouvrier).
- Pente : la rampe du décor a des marches de 0,2, le traîneau survole le creux des marches (visible seulement au ras du sol).
- Hommes au levier en silhouette : ils ne pèsent qu'à un à-coup sur deux. Leviers `'arriere'` même quand le bloc sort par le côté (c'est le storyboard ; `'gauche'` / `'droite'` existent mais masquent le bloc côté caméra).
- À-coups à moins de 16 images d'intervalle : les postures se chevauchent.

## Contrôle
**Note : 6,5 / 10 à la reprise, 8 / 10 après corrections.**

Vérifié et jugé bon sans y toucher : l'effort se sent (anticipation, plongée, écrasement, rebond, traîneau qui avance par crans en piquant du nez, poussière aux patins) ; la corde est tendue et passe par les mains ; la vague de 0 à 6 images casse l'effet figurines sans chevauchement ; à-coups calables à l'image près ; pose intégrée, dégagement, corde lâchée ; exports présents sous les noms imposés (`Convoi`, `aCoupsConvoi`, `reperesConvoi`) ; fonctions pures (ni `Math.random`, ni `Date`, ni `useFrame`) ; aucun maillage refait (pavés du kit, matières et textures en cache) ; tenue juste, aucun fouet, aucune roue, personne ne verse d'eau.

Corrigé :
1. **Passage détaillés → silhouettes** (le défaut n° 1) : les silhouettes étaient des aplats « jouet » à deux points d'yeux, tête de 0,66, à côté d'ouvriers texturés (`controle/avant/f108.png`, `f155.png`). Elles prennent les textures de l'agent ouvrier (`texturesSilhouette`, `SILHOUETTE_TETE`) : grain de pixels, yeux blancs à pupille, pectoraux, pagne. Elles sont aussi assorties aux hommes au levier en silhouette.
2. **Effet figurines dans une file de silhouettes** : chacune a son allure (inclinaison, tassement, port des bras), tourne la tête entre deux à-coups et garde le visage relevé pendant l'effort (avant : douze poses identiques, des carrés de cheveux vus d'en haut).
3. **S01 infaisable au vrai minutage** : « bloc » (61) et « posé » (70) sont à 9 images ; l'à-coup sur « bloc » était supprimé sans prévenir. Le dernier élan peut maintenant finir pendant que les leviers mordent (le bloc suit le traîneau).
4. **S10 infaisable** : rien ne permettait de faire boire le meneur. Ajout de `sequences` et de `caches`, repères `cote`, `retard`, `graine`, `depart`.
5. **S11** : les haleurs précèdent le traîneau de 7 blocs ; arrivant face au mur, le bloc reste 8 blocs en arrière. Ajout de `ancre: 'tete'` ; le plan modèle longe le pied.
6. **S09** : mains et corde illisibles de face. Ajout de `boutLibre` et `epaisseurCorde` ; caméra de départ refaite.
7. Composition de test : six plans « réalisateur » au vrai minutage ; scène D recadrée.

Ce qui reste faible, et comment le contourner :
- **Très gros plan sur les mains** : en blocs, à moins de 3 unités, ce n'est qu'un tas de pavés (`controle/iteration1/s09_v1.png` à `s09_v3.png`). Commencer S09 à 4 unités, de trois quarts du côté de la corde, avec `boutLibre: 0.7` et `epaisseurCorde: 0.1`.
- **De face, les cordes sont presque invisibles** (les bras les cachent) et la file G est masquée par la file D. `ecartFiles: 1.5`, caméra décalée de 3 unités sur le côté et haute de 3 à 4 ; essayer `corde: 'interieur'` (les deux cordes filent entre les files jusqu'au traîneau).
- **De dos, silhouettes et détaillés sont des pavés bruns** en paquet (S11). Rester de trois quarts, à 6 unités au plus, ou filmer de profil.
- **Cadre vertical contre convoi long** : de profil à 15 unités, le cadre fait 5 unités de large pour un convoi de 9,7. On montre un traîneau à la fois ; en enfilade (scène C1), les équipes deviennent petites.
- **S02** : les mots donnent des « toc » irréguliers (169, 184, 211) ; le travelling doit filer de 12 unités en 10 images entre les deux premiers. Deux convois ne peuvent pas servir des logements distants de moins de 12 unités (3 logements) : l'homme de tête du suivant entrerait dans les hommes au levier du précédent. Si c'est trop brusque, demander de l'air à l'assemblage ou ne poser que deux blocs.
- **Ouvrier détaillé en plein effort** : il s'accroupit très bas, pagne au sol (pose de l'agent ouvrier) ; de profil c'est fort, de face on ne lit que des têtes.
- **Contre-jour** : `contreJour` n'agit que sur les silhouettes ; les visages détaillés tombent au noir sans une lampe d'appoint (`<pointLight color="#ffcf9a" intensity={6} distance={16} decay={1.2} />` près de la caméra, comme dans `planS09`).
- **Avec `boutLibre: 0.7`**, le bout de corde pend devant le pagne du meneur, surtout après `lache` : revenir à 0,24 pour S11.
- **Notre bloc à l'ombre** vire au gris clair (tuile et look, pas le convoi).
