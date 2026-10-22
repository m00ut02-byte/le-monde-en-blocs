# Notice « foret-cretace » : la forêt du Crétacé (vidéo 16, dinosaures)

UN seul décor pour toute la vidéo. `npx tsc --noEmit -p .` passe. Vérifié sur 27 images fixes (9 caméras × 3 looks) avec un bouche-trou humain de 1,9 m : `out/blocs/dinos/foret/planche.png` (lignes : jour, matin, nuit ; colonnes : clairiere, sousFronde, berge, camp, arbre, sentier, solRasant, cycas, recul). Itérations : `v1` … `v4`.

## Fichiers
- `src/blocs/dinos/decors/Foret.tsx` : `ForetCretace`, `Cycas`, `Araucaria`, `FougereArbo`, `Fronde` (réexport), `REPERES_FORET`, types `PropsForet`, `PropsCycas`, `PropsAraucaria`, `PropsFougereArbo`, `PropsFronde`, `LookForet`, `NomCameraForet` (tous réexportés par `decors/index.ts`).
- `decors/foret/textures.ts` (atlas propre : mousse, terre, litière, boue, sentier, écorce rousse, aiguilles, palmes, graines, fougères, prêle) ; `mailleur.ts` (mailleur du bush de la vidéo 4 recopié, plus un attribut `souple` pour le vent ; `matiereForet`, `matiereBoue`, `matiereCubesForet`, `TEMPS_VENT`, `FORCE_VENT`) ; `plantes.ts` (`cycas`, `grainesCycas`, `araucaria`, `conifere`, `fougereArbo`, `troncMoussu`, `geometrieCubes`, `preles`) ; `terrain.ts` (sol, semis, lointain, volcans, eau ; `hauteurSol`, `zSentier`) ; `lumieres.ts` (looks) ; `vie.tsx` (rais, poussière, libellules, lucioles, brume basse) ; `fronde.tsx`.
- Test : `src/blocs/dinos/tests/TestForet.tsx` (`DinosTestForet`, 300 images : visite 9 caméras × 3 looks). Exploration : `--props='{"vue":"camp","look":"nuit","f":30,"cam":{…},"nus":true,"ecrase":1,"graines":1}'`. Images groupées : `node out/blocs/dinos/foret/stills.mjs <dossier> [vues] [looks]`.
- `src/blocs/wombat/**` n'est pas modifié (seul `Lune` du bush est importé).

## Emploi
```tsx
import { ForetCretace, Cycas, Fronde, REPERES_FORET as RF } from '../decors/index';
const cam = RF.cameras.camp;
<Stage width={1080} height={1920} cam={cam} look={RF.look('nuit', cam)} frame={f} {...RF.ombres(cam)}>
  <ForetCretace look="nuit" f={f} />
  {/* feu, voyageur, dinos… posés 2 cm au-dessus du sol */}
</Stage>
```
Le look se passe AUX DEUX : `RF.look(nom, cam)` au Stage (brume reculée en grand recul) et `look={nom}` au décor (rais, brume basse, lucioles, lune, teinte des volcans).

| Prop de `ForetCretace` | Défaut | Rôle |
|---|---|---|
| `look` | `'jour'` | `jour` (soleil chaud du nord-ouest, rais, poussière, libellules), `matin` (soleil rasant de l'est, brume basse en nappes), `nuit` (lune bleue, étoiles, lucioles, rais de lune ; la lumière chaude du feu est fournie par le chapitre) |
| `fougeresEcrasees` | 0 | 0 → 1 : les fougères des deux bords du sentier s'aplatissent (×0,22 en hauteur), des frondes couchées apparaissent sur la terre |
| `sansPlateforme` | false | retire les deux grosses branches porteuses de l'araucaria (la plateforme elle-même est posée par la brique camp) |
| `grainesCycas` | 0 | 0 → 1 : les graines du cycas vedette gonflent (×1,32), montent et luisent |
| `sansCycas` | false | retire le cycas vedette (si le chapitre pose son propre `<Cycas>`) |
| `vie` | true | rais, poussière, libellules, lucioles, brume basse |
| `f` | image courante | temps du vent et de la vie |

Pièces seules (pied en `at`, `yaw` en degrés ; toutes ondulent au vent) :
- `<Cycas at yaw taille=1.8 graines=0…1 graine />` (cône à ≈ 0,78 m pour une taille de 1,8)
- `<Araucaria at yaw hauteur=25 graine detail='vedette' | 'pres' | 'loin' />`
- `<FougereArbo at yaw stipe=3.5 envergure=2.8 graine />` (stipe 0 = fougère basse)
- `<Fronde at yaw longueur=2.4 inclinaison=35 courbure=0.1 amplitude=1 roulis=0 graine f />` : grande fronde articulée (12 segments) de premier plan, qui ondule.

## Plan du décor (1 unité = 1 m, +X est, +Z sud, sol à y = 0)
| Élément | Position | Cotes |
|---|---|---|
| Clairière (`centre`) | (0, 0, 0) | rayon ≈ 7 : litière brune, terre sombre, plaques de mousse, prêles, fougères basses ; dégagée sur 1,8 m autour du centre |
| Feu (`feu`) | (1,5 ; 0 ; 1,5) | dégagé sur 1,4 m |
| Cycas vedette (`cycas`, `cycasCone`) | (−3, 0, 2) | 1,8 m, cône à y ≈ 0,78 |
| Grand araucaria (`araucaria`) | (5, 0, −3) | 25 m, fût nu jusqu'à ≈ 11 m ; deux branches porteuses à y = 4,3 (dessus ≈ 4,42) vers la clairière |
| Plateforme (`plateforme`) | centre ≈ (3,7 ; 4,5 ; −2,2) | `cap` (degrés), `taille` 2,5 × 2, `piedEchelle` au sol |
| Cachette S02 (`cachette`) | (−5 ; 0 ; 3,6) | sous la grande fougère arborescente en (−6,1 ; 4,4) |
| Haie de fougères arborescentes | z ≈ −8,6 à −10, x de −9 à 4 | ouverture x ∈ [−1,8 ; 3,4] vers la rivière ; `trex` = (−4 ; 0 ; −10,5) juste derrière |
| Berge | boue à y = 0 de z = −11 à −12,4, puis à y = −0,25 jusqu'à z = −14 | `riviere.genoux` (0,3 ; −0,25 ; −13,4), `riviere.main`, `riviere.crocodile` (0,3 ; −0,4 ; −15,2) |
| Rivière | eau à y = −0,4, de z ≈ −14 à −30 | fond à −1 dès z = −14,8, lit à −1,5 |
| Sentier (`sentier`) | z = `sentier.z(x)` = 14 + 0,45 sin(x/11), x de −60 à 60 | terre piétinée, 2,9 m de large, sol à y = 0 |
| Lointain | hors de x ∈ [−48, 48], z ∈ [−48, 36] | dalles à y = −0,13 et forêt en pavés jusqu'à 480 m ; volcans et collines à 500-1 000 m |

Aussi : `hauteurSol(x, z)` (0 partout hors de la rivière), `zoneDetail`, `looks`, `look(nom, cam)`, `ombres(cam)`.

## Caméras (`REPERES_FORET.cameras`)
| Nom | Pour | Cadre |
|---|---|---|
| `clairiere` | S01-S03 | large vers le nord, araucaria à droite, cimes en haut |
| `sousFronde` | S02 | à hauteur d'accroupi vers la cachette (ajouter une `Fronde` au premier plan, ex. at (−2,6 ; 0,2 ; 6,3), yaw −150, roulis −20) |
| `berge` | S04-S05 | la berge et la rivière, forêt d'en face en haut |
| `camp` | S06, S08, S11 | feu, cycas à gauche, pied de l'araucaria |
| `arbre` | S07 | l'araucaria vu d'en bas, branches porteuses à 4,3 m |
| `sentier` | S07 | depuis la plateforme, le sentier en contrebas |
| `solRasant` | S09 (matin) | au ras du sol : litière, mousses, prêles, fougères basses (premier plan composé exprès) |
| `cycas` | S10 | plongée sur le cône de graines |
| `recul` | S12 | voyageur petit au camp, haie de fougères derrière lui |

## Performances
Tout est construit une fois par onglet (≈ 2 s au premier rendu). Une image fixe se rend en 8 à 11 s, chargement de la page compris (`stills.mjs`, `--gl=angle`). Le sol tient en une géométrie, toute la végétation détaillée en une autre, le couvert et le lointain en pavés : une dizaine d'appels de dessin.

## Anti-clignotement
- Sol en grain de 25 cm (dessus à 0 ; −0,25 ; −0,5…). Eau à −0,4, jamais sur un multiple de 25 cm ; ses côtés sont cachés dans les berges (z = −11,55 et −31,55).
- Dalles lointaines à −0,13, glissées sous le bord de la zone détaillée.
- Grilles bois et feuillage d'un même arbre décalées de 1,7 à 1,9 cm.
- Nappes de brume à 0,27 / 0,63 / 1,07 / 1,61 / 2,43.
- Les autres briques posent leurs objets à y ≥ 0,02.

## Limites connues
- `berge` : la boue du premier plan reste claire (beige) de jour et pâle bleutée la nuit ; la ligne d'eau est droite devant le camp.
- `arbre`, `clairiere` : un peu de ciel bleu clair entre les cimes en haut du cadre.
- Nuit sombre : elle n'est vraiment lisible qu'avec le feu du chapitre. La lune (reprise du bush) est basse au nord, souvent cachée par les arbres.
- Cycas en gros plan : palmes en petits blocs un peu touffus.
- Le vent ne déplace pas les ombres (décalage de quelques cm).
- Rien de détaillé hors de la zone x ∈ [−48, 48], z ∈ [−48, 36] (pavés) : pas de caméra haute qui regarde loin vers le bas.
- `sansLibellules` (vidéo 16, assemblage) : retire les libellules ; à mettre sur les plans à caméra proche du sol (une libellule qui frôle l'objectif se lit comme un carré noir).
