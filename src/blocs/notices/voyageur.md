# Notice « voyageur » — le héros de la vidéo 6 (un trou à travers la Terre) et ses gestes

Extension de l'humain en blocs. Rien d'existant n'a été renommé ; tout est facultatif. Les vidéos 1 à 5 se rendent à l'identique (contrôle : `PontTestHumains` 40 et 200, `BarrageTestHumain` 110, identiques au pixel avant/après).

## Fichiers
- `src/blocs/persos/Humain.tsx` : **toujours importer d'ici** (`Humain`, constantes, `repereHumain`, `mainsHumain`, `placeAuBord`…).
- `src/blocs/persos/humain/tunnel.ts` (les 10 gestes), `tunnelTextures.ts` (habits, couleurs `VOYAGEUR`), `tunnelTenue.tsx` (casque, lunettes, col, sac, montre).
- Ajouts minimes : `humain/ouvrier.ts` (type `ActionTunnel`, options `humeur`, `frein`, `assis`), `humain/textures.ts` (tenue `'voyageur'` et sa palette).
- Test : `src/blocs/tunnel/tests/TestVoyageur.tsx` (`TunnelTestVoyageur`, 300 images) ; un essai seul : props `{"essai":"chute"}` (tenues, portrait, penche, ajuste, plonge, chute, apesanteur, remonte, bord, montre), `"sac":true`, `"cam":[px,py,pz,cx,cy,cz,focale]`.
- Images : `out/blocs/tunnel/voyageur/planche.png` (20 vues), `final/`, `avant/` et `apres/` (non-régression), `stills.mjs` (plusieurs images en un seul lancement).

## La tenue : `tenue="voyageur"`
Hauteur 1,9, regarde +Z à yaw 0, **+X = sa main GAUCHE**. Combinaison orange vif (fermeture éclair, écusson bleu, bande claire, ceinture grise), casque blanc à bande rouge, grosses lunettes d'aviateur, gants clairs, bottes sombres, montre au poignet gauche. Toutes les actions de l'humain marchent avec elle (`idle`, `marche`, `victoire`…).

| prop de `<Humain>` | effet |
|---|---|
| `visiere` | lunettes : 0 = relevées sur le casque … 1 = baissées sur les yeux. Absent : ce que dit le geste (`pencheTrou` : relevées ; `ajusteLunettes` : il les baisse ; tout le reste : baissées) |
| `lunettes={false}` | sans lunettes |
| `chapeau={false}` | sans casque |
| `sac` | sac à dos (défaut : sans) |
| `expr`, `bouche` | imposent le visage, comme toujours |

Visages utiles (tous existants) : curieux `surpris` + bouche `O` ; décidé `carnassier` + `coin` ; terreur `panique` + `cri` ; euphorie `joie` (+ `rire`) ; béat `content` ; concentré `concentre` ; soulagé `ravi` + `sourire` ; blasé-content `flegme` + `coin`. Les yeux se lisent à travers les verres.
Pièces seules : `<LunettesAviateur at rot taille />` (origine entre les verres), `<CasqueVoyageur />` (origine = centre de la tête).

## Les gestes (`action=…`, images LOCALES ; enchaînables par `sequence`, fondu de 8 images)
Options communes : `cles`, `cote`, `tourne` (lacet de la tête ou du corps, degrés), `effets={false}`.

### Au sol (pivot = ses pieds)
| action | ce qu'il fait | `cles` (défauts) | constantes, repères |
|---|---|---|---|
| `'pencheTrou'` | se penche (mains sur les genoux), regarde dedans bouche bée, pousse un caillou du pied, le regarde tomber, tend l'oreille main en cornet, perplexe. `cote` = l'oreille tendue (défaut +1) : **sa tête se tourne de l'autre côté, y mettre la caméra** | `PENCHE_CLES = { penche: 10, caillou: 30, ecoute: 46, releve: 100000 }` | `PENCHE_DUREE` 90 ; `PENCHE_BORD` = 0,45 : **le vide commence 0,45 devant ses pieds** (le planter sur la margelle, `at.y` = son dessus) ; `caillouTrou(f, cles)` et repère `caillou` (le caillou est dessiné par le geste, il tombe 7 blocs) |
| `'ajusteLunettes'` | attrape ses lunettes relevées à deux mains, les baisse (elles claquent, sa tête encaisse), poings serrés, hoche, décidé | `AJUSTE_CLES = { saisit: 7, baisse: 15, pret: 26 }` | `AJUSTE_DUREE` 44 ; `visiereAjuste(f, cles)` |
| `'plonge'` | se ramasse, deux foulées, appel sur la margelle, plongeon bras en avant, cri muet ; **il part tout seul** (pas d'`avance`) et continue de tomber sous le sol | `PLONGE_CLES = { elan: 8, appel: 22 }` + `portee` | `PLONGE_APPEL` = `[0, 0,25, 0,55]` (dessus de la margelle, ou `cible`) ; `PLONGE_PORTEE` = 2,2 : son centre passe au niveau du sol 2,2 devant son départ (= le milieu du trou depuis la place du contrat), `PLONGE_VOL` = 23 images après l'appel ; `centrePlonge(f, { cles, cible })` ; `PLONGE_DUREE` 60 ; repère `appel` |

### En l'air (pivot `at` = le CENTRE du corps ; le chapitre le déplace ; `CENTRE_VOYAGEUR` = 0,95)
| action | ce qu'il fait | réglages |
|---|---|---|
| `'chute'` | tête en bas, face caméra ; terreur (moulinets, pédale, cri) puis euphorie (bras en croix, grand rire) ; joues qui battent, combinaison gonflée, col et pans qui claquent | **`humeur`** 0…1 (absent : `humeurChute(f)`, bascule de l'image `CHUTE_PEUR` 34 à 64) ; en boucle |
| `'apesanteur'` | flotte et se retourne lentement (tête en bas → tête en haut, par le côté, visage toujours vers la caméra) ; ses lunettes se décollent, dérivent devant son nez, il les remet d'une main (`cote`, défaut −1) ; sourire béat, longs clignements | `APESANTEUR_CLES = { tour: 80, decolle: 12, rattrape: 60 }` ; `roulisApesanteur(f, cles)` ; repère `lunettes` |
| `'remonte'` | tête en haut, bras tendus vers le haut, jambes qui traînent ; plus il freine, plus il se détend ; rire puis émerveillé, regard vers le haut | **`frein`** 0…1 (absent : `freinRemonte(f)`, 0 → 1 en `REMONTE_DUREE` 70) ; en boucle |

Enchaînement naturel au centre : `chute` → `apesanteur` (il arrive tête en bas, repart tête en haut) → `remonte`.

### Au bord (pivot `at` = le centre du corps suspendu ; **il regarde le VIDE, le bord est dans son DOS**)
`BORD` = `[0, 0,22, −0,3]` : l'arête (à hauteur d'épaule, 0,3 derrière lui). **`placeAuBord(pointDeLArete, yaw)` → `at`** (yaw = où il regarde). Les quatre gestes partagent ce pivot : on les enchaîne sans rien déplacer. Caméra : de l'autre côté du trou.
| action | ce qu'il fait | `cles` (défauts) |
|---|---|---|
| `'attrapeBord'` | immobile en l'air (jambes qui retombent, coup d'œil en bas), puis pose tranquillement une main sur le bord (`cote`, défaut −1), flegme | `ATTRAPE_CLES = { pose: 15 }` ; `ATTRAPE_DUREE` 40 |
| `'seHisse'` | deuxième main, se ramasse (joues gonflées), une poussée et il s'assied sur le bord (bond, écrasement, poussière) | `HISSE_CLES = { deux: 5, pousse: 13, assis: 26 }` ; `HISSE_DUREE` 40 |
| `'assisBord'` | assis jambes dans le vide qui se balancent, époussette son casque (poussière), puis soulagé ; en boucle | `ASSIS_CLES = { epoussette: 12, fin: 44 }` ; `tapesCasque(cles)` → images des tapes (sons) |
| `'regardeMontre'` | lève le poignet gauche, lit, hausse les épaules paumes en l'air, moue satisfaite. Assis au bord par défaut ; **`assis={false}`** = debout (pivot aux pieds) | `MONTRE_CLES = { leve: 5, regarde: 13, hausse: 32, fin: 52 }` ; `MONTRE_DUREE` 66 ; repère `montre` |

`ACTIONS_TUNNEL` : la liste des 10 noms.

## Repères de mains
Tous les gestes donnent `repereHumain('mainG' | 'mainD', q)` ; `mainsHumain(q)` marche partout. Autres repères : `caillou`, `appel`, `lunettes`, `bord`, `montre`.

## Exemple
```tsx
import { Humain, placeAuBord, repereHumain } from '../../../persos/Humain';
import type { Etape } from '../../../persos/Humain';
// S06 : la chute, pilotée par le chapitre
<Humain f={l} action="chute" tenue="voyageur" at={centre} humeur={h} graine="zoe" />
// S09 : il sort du trou dos au bord nord (arête en [0, 0, −1,5]), face au sud et à la caméra
const at = placeAuBord([0, 0, -1.5], 0);
const suite: Etape[] = [{ de: 0, action: 'attrapeBord', cles: { pose: 15 } }, { de: 40, action: 'seHisse' }, { de: 80, action: 'assisBord' }];
<Humain f={l - tArret} sequence={suite} tenue="voyageur" at={at} graine="zoe" />   // avant tArret : action="remonte" et un `at` qui monte jusqu'à celui-ci
```
Garder la même `graine` d'un plan à l'autre.

## Limites connues
- Bras courts (0,52) et grosse tête : « bras tendus vers le haut » se lit mains de part et d'autre du casque ; la main en cornet n'atteint pas tout à fait l'oreille.
- `chute` : le visage est à l'envers (bouche au-dessus des lunettes) ; filmer de face, à hauteur du corps ou un peu plus bas.
- `apesanteur` : à mi-retournement le corps est à l'horizontale (prévoir 2,2 de large) ; les lunettes décollées n'ont plus de sangle.
- `plonge` : trajectoire fixe (seuls `cible` et `cles.portee` la règlent) ; filmer de trois quarts ou de profil, le visage ne se voit pas en vol.
- `seHisse` : un bond stylisé, sans vraie traction ; les mains glissent de quelques centimètres sur le bord.
- Entre gestes en l'air et `attrapeBord`, le pivot est le même (le centre) : fondu continu ; de `plonge` à `chute`, prévoir une coupe.
- `regardeMontre` debout ne se fond pas avec la posture assise.
- Contrôlé sur images fixes (deux passes), pas sur une séquence en mouvement.

## Ajouts de la vidéo 16 (et si tu étais téléporté chez les dinosaures ?)
Fichiers : `src/blocs/persos/humain/dinos.ts` (12 gestes, type `ActionDinos`), `src/blocs/dinos/objets/Teleport.tsx`. Ajouts minimes : `humain/ouvrier.ts` (type `ActionDinos`), `humain/tunnelTenue.tsx` (`ExtraTunnel.sac`), `Humain.tsx` (inscription, exports ; la prop `sac` vaut `sac ?? geste ?? false` : rien ne change pour les vidéos passées). Banc : `DinosTestVoyageur` (300 images ; `{"essai":"croque"}` = un geste seul aux clés par défaut, ou `"teleport"`) ; images `out/blocs/dinos/voyageur/planche.png` et `v2/`, script `out/blocs/dinos/voyageur/stills.mjs <dossier> essai:image …`.

**Avec ces gestes : lunettes RELEVÉES sur le casque (visage lisible) et SAC porté** ; `visiere={1}` / `sac={false}` pour changer. Images LOCALES ; `cles` déplace les instants ; `expr` / `bouche` imposent le visage ; `tourne` oriente le regard. Aucun geste n'avance tout seul.

### Debout / au sol (pivot = ses pieds)
| action | ce qu'il fait | `cles` (défauts), constantes | repères |
|---|---|---|---|
| `arrivee` | accroupi yeux fermés, une main au sol ; se tasse, se relève (rebond), tour d'horizon gauche puis droite, bouche bée, bras écartés, ébahi | `ARRIVEE_CLES = { releve: 14, regarde: 28, ebahi: 58 }` ; poussière à l'image 0 | mains |
| `departCourse` | se ramasse, part en courant (cri), freine en moulinant des bras, se ravise, penaud, main derrière la tête | `DEPART_CLES = { elan: 8, stop: 18, ravise: 28 }` ; le corps avance de `DEPART_AVANCE` 0,35 puis revient à 0,15 | mains |
| `accroupiObserve` | accroupi mains sur les genoux, la tête balaie gauche ↔ droite par paliers (boucle), concentré | `OBSERVE_PERIODE` 64 ; `tourne` = amplitude (45°) | mains |
| `retientSouffle` | accroupi : inspire, joues gonflées, deux mains sur la bouche, tremble, regard de côté (`tourne`, défaut 35) ; puis souffle, essoufflé | `SOUFFLE_CLES = { inspire: 6, tient: 12, souffle: 70 }` | mains |
| `tendMainEau` | s'agenouille (genou droit à terre), se penche, main droite tendue vers l'eau | `EAU_CLES = { genou: 12, tend: 28 }` ; `cible` (défaut `EAU_MAIN` = [−0,1, −0,1, 0,92] : la berge descend) | `eau`, mains |
| `reculChute` | part de la pose finale de `tendMainEau` : bondit (panique, cri, casque qui saute), recule en battant des bras, tombe sur les fesses (écrasement, jambes en l'air, poussière), appuyé sur les mains, tremble de peur | `RECUL_CLES = { sursaut: 2, recule: 8, chute: 18 }` ; fesses à `RECUL_DISTANCE` 1,1 derrière | `assise`, mains |
| `frotteBaton` | un genou à terre, penché : main gauche sur le haut du bâton, main droite scie l'archet (effort) ; à `flamme` il se redresse, poings levés, grand rire | `FROTTE_CLES = { debut: 8, flamme: 60 }` ; `ARCHET` = { pointe [0,06, 0,03, 0,46] (bas du bâton), haut [0,06, 0,42, 0,46], x −0,27, y 0,36, z 0,46, course 0,36, periode 10 } ; **`archetVaEtVient(f, cles)`** → 0…1 synchrone de la main, à passer au `t` de l'`Archet` du camp | `archet` (= main droite), `baton`, `poignee` (main gauche) |
| `tendMainRetire` | tend la main droite (doigt) vers la plante, curieux ; la retire d'un coup contre sa poitrine (sursaut, recul), la secoue, inquiet | `RETIRE_CLES = { tend: 14, retire: 30 }` ; `cible` (défaut `CYCAS_MAIN` = [−0,12, 0,95, 0,78]) | `cycas`, mains |
| `croque` | regarde la larve (perplexe), la porte à la bouche, croque (hochement), grimace « beurk » (yeux en croix, frisson), mâche, surpris, puis ravi, **pouce levé main gauche**, clin d'œil, étincelles | `CROQUE_CLES = { porte: 10, croque: 18, grimace: 22, gout: 44, pouce: 58 }` ; **`assis`** = assis par terre (pivot = sol sous les fesses) | **`larve`** (= main droite), `pouce`, `bouche` |

### Assis (pivot = la surface sous ses fesses)
| action | ce qu'il fait | réglages | repères |
|---|---|---|---|
| `assisPlateforme` | assis au bord, **regarde vers +Z**, jambes dans le vide qui se balancent, mains sur le plancher, tête penchée vers le bas qui suit ce qui passe, content (boucle). **Pivot = l'arête du plancher, sur le dessus** ; fesses `PLATEFORME_RECUL` 0,18 en arrière | `tourne` : lacet moyen | `assise` |
| `assisFeu` | assis par terre, genoux relevés, bras autour des genoux, se berce, coups d'œil inquiets sur les côtés ; feu devant lui (+Z, ≈ 1 m) | `tourne` | `assise` |
| `insouciant` | assis, adossé sur la main gauche, jambes tendues croisées, mange (main droite à la bouche) puis sifflote (bouche pincée) en dodelinant, yeux mi-clos béats ; boucle | `INSOUCIANT_PERIODE` 72 (bouchée à 40 %) ; `tourne` | **`brochette`** (= main droite), `assise` |

Enchaînements naturels (`sequence`) : `tendMainEau` → `reculChute` (même pivot) ; `accroupiObserve` → `retientSouffle` ; `assisFeu` → `insouciant`. Faire commencer `arrivee` au pic de l'éclair.

### L'éclair : `Teleport` (`dinos/objets/Teleport.tsx`, exporté par `dinos/objets/index.ts`)
`<Teleport t={l / 30} at={[x, 0, z]} />` (t 0…1 ≈ 1 s ; pivot = le sol). Charge (anneau de blocs bleus au sol, étincelles qui convergent, filet de lumière) → **pic à `TELEPORT_PIC` = 0,22** (colonne de 16 m pleine, lumière ponctuelle forte : y faire commencer `arrivee`) → onde de choc au sol, étincelles projetées, 9 touffes de fougères qui se couchent puis se relèvent → retombée. Props : `fougeres={false}` (le décor fournit les siennes), `lumiere={false}`, `graine`. Outils : `eclatTeleport(t)` (0…1 : flash d'écran, son), `soufflePlante(t, dist)` (couchage d'une plante du décor à `dist` m, l'onde arrive plus tard au loin), `TELEPORT_RAYON` 3,2. Tout est additif, à +3 / +4 / +5 cm du sol (jamais coplanaire avec le sol de la forêt).

```tsx
import { Humain, archetVaEtVient, repereHumain } from '../../persos/Humain';
import { Teleport, TELEPORT_PIC } from '../objets/index';
const pic = Math.round(TELEPORT_PIC * 30);
<Teleport t={l / 30} at={P} />
{l >= pic ? <Humain f={l - pic} action="arrivee" tenue="voyageur" at={P} yaw={20} graine="zoe" /> : null}
// S06 : feu à l'archet (API exacte de l'Archet : notice camp-dinos.md)
const q = { f: l, action: 'frotteBaton' as const, at: A, yaw: 200, graine: 'zoe' };
<Humain {...q} tenue="voyageur" />
// archet dans la main droite : repereHumain('archet', q), va-et-vient archetVaEtVient(l)
// S11 : larve dans la main : repereHumain('larve', { f: l, action: 'croque', at, yaw, graine })
```

### Limites connues (vidéo 16)
- Contrôlé sur images fixes (deux passes), pas en mouvement ; `departCourse` et `reculChute` se lisent mieux de trois quarts.
- `tendMainEau` : penché fort (≈ 38°), filmer de profil ou de trois quarts ; au-delà de 0,1 sous ses pieds le bras se tend sans atteindre la cible.
- Bâton, archet, larve, brochette ne sont PAS dessinés (brique camp) ; la main gauche peut cacher le haut du bâton.
- `Teleport` : au pic la colonne blanchit le personnage (voulu) et monte à 16 m.
