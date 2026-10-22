# Notice « humains du pont » — l'acheteur, le gentleman, l'ouvrier de chantier et leurs gestes (vidéo 5)

Extension de l'humain en blocs pour « le pont de Londres ». Rien d'existant n'a été renommé ni supprimé ; tout ce qui est nouveau est facultatif. Les vidéos 1 à 4 se rendent à l'identique (voir « Contrôle »).

## Fichiers
- `src/blocs/persos/Humain.tsx` : composant `Humain` (prop `parapluie`), réexporte tout ce qui suit. **Toujours importer depuis `Humain.tsx`** (c'est lui qui charge les gestes).
- `src/blocs/persos/humain/pont.ts` : les 12 gestes, leurs constantes, `priseHumain`, `mainsHumain`
- `src/blocs/persos/humain/pontTextures.ts` : habits des trois tenues ; `pontTenue.tsx` : coiffes, cravate, basques, parapluie
- `src/blocs/persos/humain/textures.ts` : palettes de peau des trois tenues, expressions et bouches ajoutées
- `src/blocs/pont/tests/TestHumains.tsx` : composition `PontTestHumains` (300 images)

Import : `import { Humain, priseHumain, mainsHumain, repereHumain, placeFaceAFace, … } from '../../persos/Humain'` (depuis `chapitres/cn/` : `'../../../persos/Humain'`).

## 1. Les tenues
Hauteur 1,9 (taille 1), pivot au sol, regarde +Z à yaw 0, **+X = sa main GAUCHE**. Toutes les actions (anciennes et nouvelles) marchent avec toutes les tenues : `idle`, `marche`, `victoire`, `surpris`…

| `tenue` | à quoi il ressemble |
|---|---|
| `'acheteur'` | LE héros. Américain hâlé aux tempes argentées, gros sourcils, yeux bleus ; **costume bleu ciel** ouvert sur une chemise blanche, **cravate rouge en relief qui ballotte** (elle pend à la verticale quand il se penche, vole quand il saute), pochette blanche, ceinture à boucle dorée, santiags brunes ; **chapeau de cow-boy crème** à ruban rouge-brun (1,12 de large : attention à ce qu'il touche). `lunettes` (prop existante) lui met les lunettes du chercheur : facultatif, non par défaut |
| `'gentleman'` | Londonien pâle à moustache sombre ; veston noir boutonné, **œillet rouge** à la boutonnière, cravate gris perle, pantalon gris rayé, guêtres claires, **chapeau melon** ; **parapluie noir fermé** (`parapluie={false}` pour l'enlever) : tenu comme une canne dans la main libre, ou pendu au creux du bras quand le geste prend les deux mains |
| `'ouvrierChantier'` | salopette de jean à surpiqûres dorées sur une chemise à gros carreaux, manches roulées, grosses chaussures, barbe de trois jours, **casque de chantier**. **3 variantes** tirées de `physique ?? graine` : 0 = chemise rouge, casque jaune, peau claire, cheveux bruns ; 1 = chemise verte, casque blanc, peau foncée ; 2 = chemise moutarde, casque orange, roux. **`physique="0"` (ou "1", "2") impose la variante** |

Props ajoutées à `Humain` : `parapluie?: boolean` (gentleman, défaut true). `chapeau={false}` = tête nue (les trois tenues). Coiffe seule (tombée, posée) : `<CoiffePont tenue="acheteur" at rot taille />` (origine = centre du dessous du bord, +Z = l'avant). Parapluie seul : `<ParapluieFerme de={main} vers={pointVisé} />`.

### Expressions ajoutées (`expr`, pour toutes les tenues)
| `expr` | visage | bouche par défaut |
|---|---|---|
| `'ravi'` | yeux rieurs « ^ ^ », sourcils en arc, joues roses | `'dents'` : large sourire à deux rangées de dents |
| `'carnassier'` | paupières lourdes, sourcils froncés | `'dents'` |
| `'essouffle'` | yeux mi-clos, sourcils inquiets, écarlate | `'halete'` : bouche ouverte, langue pendante |
| `'perplexe'` | un sourcil en l'air, l'autre bas, un œil plissé | `'moue'` |
| `'flegme'` | paupières lourdes, un sourcil levé (le gentleman) | `'boude'` (petite bouche sous la moustache) |
| `'joie'` | yeux rieurs, sourcils hauts | `'rire'` : grand rire, dents et langue |

Déjà là et utiles : `'effort'`, `'gonfle'`, `'inquiet'`, `'panique'`, `'idee'`, `'concentre'`. L'acheteur « toujours ravi de lui » au repos : `action="idle" expr="ravi"` ; le gentleman : `expr="flegme"`.

## 2. Les gestes (`action=…`), en images LOCALES
Tous réglables par `cles` (instants par nom), `cote` (+1 = sa gauche), `tourne` (lacet de la tête vers la caméra à la fin du geste, degrés, > 0 = vers sa gauche), `effets={false}` (sans poussière ni éclats). Ils s'enchaînent avec `sequence` (fondu de 8 images, avances cumulées), comme ceux de l'ouvrier et du garde.

| action | ce qu'il fait | `cles` (défauts) | constantes et fonctions |
|---|---|---|---|
| `'plantePancarte'` | porte le piquet d'une main (`cote`, défaut −1 = sa droite), le lève (sur la pointe des pieds, langue tirée), le plante d'un coup sec (écrasement, éclats de granit, le piquet vibre), lâche, recule d'un pas, poings sur les hanches, admire, puis sourit à la caméra | `PLANTE_CLES = { leve: 6, plante: 18, recule: 32 }` | `PLANTE_DUREE` = 64 ; `planteCible(cote)` = `[cote × 0,6, 0,6, 0,5]` (dessus d'un parapet de 0,6, sur son côté ; ou `cible`) ; `PANCARTE_PRISE` = 0,42 (main au-dessus de la pointe) ; `PLANTE_ENFONCE` = 0,08 ; `vibrationPancarte(f, cles)` ; prise **`pancarte`** |
| `'frotteMains'` | en boucle : mains frottées devant la poitrine, épaules rentrées, se balance sur ses talons, coups d'œil de côté, « hé hé » ; sourire carnassier, ravi par moments | — | — |
| `'serreMain'` | tend la main (`cote`, défaut −1), fait un pas, serre et secoue. `allure` = enthousiasme : 1 = l'acheteur (tout le corps suit), 0,3 = le gentleman raide qui se fait secouer | `SERRE_CLES = { tend: 6, serre: 14, lache: 100000 }` | `SERRE_MAIN` = `[0, 0,98, 0,7]` ; `SERRE_DISTANCE` = 1,4 ; **`placeFaceAFace({ at, yaw, taille }, distance?)`** → `{ at, yaw }` du second ; `secousseMain(f, cles)` (hauteur de la poignée : la même pour les deux s'ils partagent `f` et `cles`) ; `secoussesMain(f, cles)` → images des secousses (sons) ; repère `poignee` |
| `'tireCordeVain'` | empoigne la corde tendue devant lui (elle part vers +Z, vers le pont), s'arc-boute en arrière, donne trois coups (joues gonflées, sueur), ses pieds patinent (poussière, il est tiré de 0,3 vers l'avant), la corde lui échappe et tombe, il reste plié en deux, mains sur les genoux, à souffler ; s'essuie le front, relève la tête, perplexe | `VAIN_CLES = { saisit: 6, tire: 16, glisse: 46, lache: 68, souffle: 96 }` | `VAIN_DUREE` = 150 ; `VAIN_COUP` = 10 ; `coupsVain(cles)` → images des coups ; `tensionCorde(f, cles)` 0…1 ; repères **`cordeAvant`**, **`cordeArriere`** (les deux mains ; après `lache`, la corde par terre) : `mainsCorde({ …, action: 'tireCordeVain' })` marche aussi |
| `'peintNumero'` | debout À CÔTÉ du bloc (les deux font face à la caméra), penché vers lui, peint trois traits (langue tirée, clignement après chaque trait), puis se tourne, ravi, pinceau brandi. Pinceau dans la main `cote` (défaut +1), pot dans l'autre | `PEINT_CLES = { c1: 12, c2: 26, c3: 40, fini: 54 }` | `PEINT_DUREE` = 80 ; `PEINT_TRAIT` = 8 (durée d'un trait) ; `peintCible(cote)` = `[cote × 0,8, 0,95, 0,25]` = centre du numéro, sur une face tournée vers +Z (ou `cible`) ; `PEINT_TRAITS` (les 3 segments, dans le plan de la face) ; **`progresPeinture(f, cles)`** 0…3 ; `PINCEAU.longueur` = 0,3 ; prises **`pinceau`**, **`pot`** ; repères `pinceauPointe`, `numero` |
| `'lisPlan'` | tient le plan à deux mains, le lit (yeux qui balaient), lève les yeux vers le chantier, penche la tête de plus en plus, fait pivoter la feuille pour comprendre, la retourne d'un coup (elle saute et tourne dans ses mains), « ah ! » : petit bond, yeux écarquillés, puis ravi | `PLAN_CLES = { penche: 16, retourne: 38, ah: 47, incline: 60 }` (`incline` = inclinaison de la feuille au-dessus de l'horizontale, degrés) | `PLAN_DUREE` = 80 ; `PLAN` = `{ l: 0,62, h: 0,44, centre: [0, 1,02, 0,4] }` ; `tourPlan(f, cles)` (180 = à l'envers → 0) ; prise **`plan`** ; repères `planG`, `planD` |
| `'chercheBloc'` | sur la pointe des pieds, main en visière, regarde du côté opposé à `cote`, puis de l'autre (change de main), le voit : sursaut, bouche en O, doigt tendu vers `cote` (défaut +1), ravi | `CHERCHE_CLES = { un: 6, deux: 26, trouve: 46 }` ; `tourne` = amplitude du regard (défaut 62) | `CHERCHE_DUREE` = 70 |
| `'porteBloc'` | s'accroupit, empoigne le bloc posé devant lui par les deux bouts, l'arrache (joues gonflées), le porte contre sa poitrine en se dandinant (poussière des pas). **Il AVANCE le long de +Z** | `PORTE_CLES = { prend: 0, arret: 100000 }` (`prend` = image où le bloc est en l'air ; 0 = il le porte déjà) | `PORTE_VITESSE` = 0,0214 bloc/image, `PORTE_PAS` = 14, `PORTE_LONGUEUR` = 0,3 ; `avancePorte(f, { cles, allure })` ; `BLOC_PORTE` = `{ l: 1, h: 0,5, p: 0,5, centre: [0, 0,95, 0,34], sol: [0, 0,25, 0,6] }` ; prise **`bloc`** |
| `'caleBloc'` | part du bloc porté : le descend devant sa place, prend son élan, le pousse d'un coup à deux mains (« clic » : étincelles, poussière), s'époussette les mains, poings sur les hanches, ravi | `CALE_CLES = { pose: 10, pousse: 22, clic: 27, fier: 42 }` | `CALE_DUREE` = 76 ; `CALE_CIBLE` = `[0, 0,25, 0,85]` = centre FINAL du bloc (ou `cible` : par exemple `[0, 0,75, 0,85]` pour un deuxième rang) ; `CALE_COURSE` = 0,2 (poussée finale, le long de +Z) ; prise **`bloc`** |
| `'regardeParapet'` | arrive ravi, se penche par-dessus le parapet (une jambe se lève derrière, la cravate pend dans le vide), main en visière (`cote`, défaut −1), cherche à gauche, à droite, de plus en plus inquiet ; se redresse, se gratte le côté du chapeau (qui part de travers), l'autre main ouverte, perplexe ; jette encore un coup d'œil | `PARAPET_CLES = { penche: 8, cherche: 22, releve: 72, gratte: 84 }` | `PARAPET_DUREE` = 130 ; `PARAPET` = `{ z: 0,3, h: 0,6, e: 0,4 }` : **planter le personnage 0,3 derrière la face intérieure du parapet** |
| `'sauteJoie'` | trois sauts différents en boucle (genoux remontés ; un tour complet ; jambes écartées), bras au ciel, poings qui s'agitent ; le chapeau décolle, se dandine en l'air et lui retombe sur la tête, la cravate vole, poussière à chaque retombée | `instants` = images des décollages (sinon `SAUT_PREMIER` = 10, puis tous les `SAUT_PERIODE` = 25) | `SAUT_AIR` = 13 (il retombe 13 images après) ; `sautsJoie(f, instants?, periode?)` |
| `'accrocheEcriteau'` | porte l'écriteau d'une main (`cote`, défaut +1), le lève, le pend au clou (il se balance, reste de travers), le redresse du bout du doigt, recule d'un pas, penche la tête pour juger, hoche. Flegmatique | `ACCROCHE_CLES = { leve: 6, accroche: 20, redresse: 34, recule: 48 }` | `ACCROCHE_DUREE` = 84 ; `accrocheCible(cote)` = `[cote × 0,32, 1,3, 0,52]` = le clou (ou `cible`) : **le mur est devant lui, à z ≈ 0,55** ; `ECRITEAU` = `{ l: 0,7, h: 0,42 }` (gabarit supposé) ; `penduleEcriteau(f, cles, cote)` ; prise **`ecriteau`** |

`ACTIONS_PONT` : la liste des 12 noms. Visages par défaut pensés pour l'acheteur (ravi) ; pour un autre personnage, imposer `expr` (ex. le gentleman : `expr="flegme"`).

## 3. Où accrocher les accessoires (ils ne sont PAS dessinés par les gestes)
Trois lectures, toutes dans le MONDE, avec les mêmes arguments que `<Humain>` (`f`, `action` ou `sequence`, `at`, `yaw`, `taille`, `graine`, `cote`, `cles`, `cible`, `instants`…) :
- **`priseHumain(nom, q)` → `{ at: V3, rot: V3 } | null`** : place d'un accessoire, à donner à un `<Joint at rot>` (degrés, ordre YXZ).
- **`repereHumain(nom, q)` → `V3 | null`** (existant) : un point. Tous les gestes du pont donnent **`mainG`** et **`mainD`** (centre des mains).
- **`mainsHumain(q)` → `{ gauche: V3, droite: V3 }`** : les deux mains pour N'IMPORTE QUELLE action, anciennes comprises (`idle`, `marche`…). La valise : la pendre sous `mainsHumain(q).gauche` (poignée à la main, voir le test `serre`).

| prise | geste | origine attendue de l'objet | axes |
|---|---|---|---|
| `pancarte` | plantePancarte | la POINTE du piquet (en bas) | +Y le long du piquet, +Z = la face lisible (vers où il regarde). La main est à 0,42 au-dessus de la pointe ; panneau au-dessus de la main |
| `pinceau` | peintNumero | la main (le manche) | +Y vers les poils, à 0,3 |
| `pot` | peintNumero | le haut du pot (il pend sous l'autre main) | d'aplomb |
| `plan` | lisPlan | le centre de la feuille (0,62 × 0,44) | +Y = le haut du dessin, +Z = la face dessinée (tournée vers lui : une caméra de face voit le DOS de la feuille, une caméra par-dessus son épaule voit le dessin) |
| `bloc` | porteBloc, caleBloc | le centre du bloc (1 × 0,5 × 0,5) | grand côté le long de X (en travers de lui) |
| `ecriteau` | accrocheEcriteau | le point d'accroche (haut de la ficelle) ; le panneau pend dessous | +Z = la face lisible, tournée vers lui (dos au mur) |
| corde | tireCordeVain | deux points : `repereHumain('cordeArriere')` puis `repereHumain('cordeAvant')`, puis l'ancrage sur le pont | — |

`rotVers(direction)` → rotation (degrés YXZ) qui amène l'axe +Y d'un objet sur une direction ; `pointsBras(pose, 0|1)` → épaule, coude, main d'une pose (repère de l'action).

## 4. Exemples
```tsx
// S01 : il plante la pancarte dans le parapet, puis se frotte les mains
const tPlante = motDe('L01', 'acheté') - SHOTS.S01.from;                     // image LOCALE du coup sec
const suite: Etape[] = [
  { de: 0, action: 'plantePancarte', cles: { leve: tPlante - 12, plante: tPlante, recule: tPlante + 12 }, tourne: 20 },
  { de: tPlante + 36, action: 'frotteMains', tourne: 20 },
];
const q = { f: l, sequence: suite, at: P, yaw, graine: 'mac' };              // P : 0,3 derrière la face intérieure du parapet
<Humain {...q} tenue="acheteur" />
const pr = priseHumain('pancarte', q);
{pr ? <Joint at={pr.at} rot={pr.rot}><Pancarte … /></Joint> : null}          // origine de la Pancarte = la pointe du piquet

// S03 : poignée de main ; la valise dans la main gauche de l'acheteur
const qa = { f: l, action: 'serreMain' as const, at: A, yaw: 90, graine: 'mac' };
const b = placeFaceAFace(qa);
<Humain {...qa} tenue="acheteur" />
<Humain f={l} action="serreMain" tenue="gentleman" at={b.at} yaw={b.yaw} graine="lord" allure={0.3} expr="flegme" />
<Joint at={mainsHumain(qa).gauche} rot={[0, 90, 0]}><Valise … /></Joint>

// S04 : la corde
const qc = { f: l, action: 'tireCordeVain' as const, at: Q, yaw: versLePont, graine: 'mac' };
const av = repereHumain('cordeAvant', qc), ar = repereHumain('cordeArriere', qc);
<Corde points={[bout, ar, av, ancrageSurLePont]} … />                         // après `lache`, av et ar sont par terre

// S07 : il porte le bloc « 7 » et le cale au deuxième rang
const porte: Etape[] = [
  { de: 0, action: 'porteBloc', cles: { prend: 14, arret: tArret } },
  { de: tArret, action: 'caleBloc', fondu: 5, cible: [0, 0.75, 0.85], cles: { pose: 8, pousse: 18, clic: tClic - tArret, fier: tClic - tArret + 14 } },
];
const qb = { f: l, sequence: porte, at: D, yaw, graine: 'joe', physique: '0' };
<Humain {...qb} tenue="ouvrierChantier" />
const bl = priseHumain('bloc', qb);
{bl ? <Joint at={bl.at} rot={bl.rot}><BlocNumerote n={7} /></Joint> : null}
// place finale du bloc : D + (avancePorte(tArret, { cles: porte[0].cles }) + 0,85) le long de son +Z, centre à 0,75 de haut
```
Garder la même `graine` d'un plan à l'autre (`'mac'` pour l'acheteur, `'lord'` pour le gentleman dans le test) : mêmes clignements, mêmes tics.

## 5. Régler la mise en scène
- **Parapet** (plantePancarte, regardeParapet) : `at` = 0,3 derrière sa face intérieure. La pancarte se plante sur le côté (0,6 à sa droite) pour ne pas cacher son visage ; son panneau arrive à hauteur de sa tête.
- **regardeParapet** se filme d'en dessous, du côté du vide (test : caméra à 0,75 de haut, 4,6 devant) : on voit le visage sous le bord du chapeau et la cravate qui pend.
- **peintNumero** : le bloc est à côté de lui et sa face peinte regarde la caméra, comme lui. Poser le bloc pour que le centre du numéro soit à `peintCible(cote)` (0,95 de haut : deux blocs dessous). Faire apparaître le numéro avec `progresPeinture`.
- **accrocheEcriteau** : caméra par-dessus son épaule, du côté `cote` (test : `[-3,5, 1,7, 3,0]` pour un personnage tourné à yaw 180).
- **lisPlan** : de face on voit ses yeux par-dessus la feuille (son dos bleu) ; pour lire le dessin à l'envers, caméra haute derrière son épaule, ou baisser `incline` (30 : presque à plat) et filmer en plongée.
- **serreMain** : de profil strict on ne voit aucun visage ; filmer de trois quarts.
- Bras courts (0,52) : une main ne va pas au-delà de 0,5 de son épaule. Si une `cible` est trop loin, la main s'arrête en route ; les prises suivent la MAIN (pancarte, pinceau, corde), sauf la pancarte plantée, le bloc et l'écriteau pendu, qui restent à leur place.

## 6. Images de contrôle (`out/blocs/pont/humains/`)
- `planche.png` : les trois tenues de face et de trois quarts, les visages, chaque geste à son temps fort.
- `c1/` (première passe : planches `P_<geste>.png`, `portraits.png`), `c2/` (deuxième passe : `Q1.png`, `Q2.png`, `Q3.png`), `c3/` (images consécutives des moments à risque : `R1.png`, `R2.png`), `final/` (dernier état : 35 images nommées, `test.mp4` et sa planche).
- `avant/` et `apres/` : non-régression (`BarrageTestHumain` 20, 110, 200 ; `PyramideTestOuvrier` 10, 120, 256 ; `ParachuteTestGarde` 10, 60, 150, 280) : 8 images sur 10 identiques au pixel, les 2 autres à 8 et 21 pixels près d'un seul niveau (bruit du rendu).
- Un essai seul sur 300 images : props `{"essai":"plante"}` (`tenues`, `portrait`, `equipe`, `plante`, `frotte`, `serre`, `vain`, `peint`, `plan`, `cherche`, `bloc`, `parapet`, `saut`, `accroche`, `marche`) + `"vue":"face"|"trois"|"profil"|"dos"|"proche"|"haut"`, `"tenue"`, `"expr"`, `"lunettes"`, `"look":"ete"|"desert"|"automne"`, `"cam":[px,py,pz,cx,cy,cz,focale]`. Écrire les props dans un fichier .json et passer son chemin.
- `out/blocs/pont/humains/entree.tsx` : entrée Remotion réduite aux bancs d'essai de l'humain (pour rendre même quand le fichier d'un autre agent ne compile pas).

## 7. Limites connues
- Le chapeau de cow-boy est large (1,12) et profond (1,02) : deux personnages face à face à moins de 1,4 se touchent du chapeau ; en plongée, son bord cache les yeux.
- `serreMain` : les mains se rejoignent à 2-3 cm près (bras courts) ; à `allure` très différente entre les deux, les corps bougent différemment mais la poignée reste commune.
- `tireCordeVain` : à l'image `lache`, la corde saute de ses mains au sol en 7 images (petite discontinuité voulue : elle lui claque des mains). La corde elle-même et son ancrage ne sont pas dessinés.
- `peintNumero` : trois traits génériques (un « 7 » : barre, diagonale, petite barre) ; le vrai numéro est à faire apparaître par le décor.
- `caleBloc` suppose qu'il vient de `porteBloc` (bloc dans les bras au départ) ; avec un bloc au sol (cible à 0,25 de haut) il se plie beaucoup et son visage disparaît derrière le casque : préférer une place à 0,75 ou plus.
- `porteBloc` : `arret` l'immobilise net (pas de freinage) : enchaîner aussitôt sur `caleBloc`.
- `plantePancarte` : pendant 5 images autour du coup, la tête plonge (visage en partie caché par le bord du chapeau).
- `sauteJoie` : au deuxième saut il fait un tour complet (on voit sa nuque 4 images). Pour l'éviter, donner un seul instant, ou deux instants espacés de plus de 25 et couper avant.
- Parapluie du gentleman : en mode « bras » il pend à la verticale sans se soucier du décor ; dans `peintNumero` il est rangé (invisible).
- Les variantes de l'ouvrier de chantier changent la peau, la chemise et le casque, pas la carrure.
- Les mains n'ont pas de doigts articulés (un seul doigt tendu, pour montrer ou pousser).
