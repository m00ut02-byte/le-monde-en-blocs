# Notice « persos Hoover » : ouvriers, acrobates et ingénieur du barrage, 1931 (vidéo 10)

Extension de l'humain, sans rien changer aux vidéos 1 à 9 (comportements par défaut intacts). Fichiers : `persos/humain/hoover.ts` (11 gestes), `hooverTextures.ts` (habits, visages), `hooverTenue.tsx` (casque, chapeau, baudrier, objets dessinés) ; branchements dans `Humain.tsx`, `humain/textures.ts`, `humain/ouvrier.ts` (`ActionHoover`, option `enfoncement`). Objets seuls : `src/blocs/hoover/objets/Outils.tsx` (aussi dans `objets/index.ts`).
**Importer depuis `src/blocs/persos/Humain.tsx`** (`Humain`, `repereHumain`, `priseHumain`, `mainsHumain`, constantes ci-dessous).
Banc d'essai : `HooverTestPersos` (`src/blocs/hoover/tests/TestPersos.tsx`, 300 images ; un essai seul : props `{"essai":"…"}` parmi tenues, tenues2, eponge, saute, pietine, glace, grelotte, pouce, plan, beton, suspendu, marteau, allume). Planche : `out/blocs/hoover/persos/planche.png` ; stills : `node out/blocs/hoover/persos/stills.mjs <dossier> essai:image …`.

## Tenues (`tenue=…`) : 1,9 de haut, regarde +Z, +X = sa main GAUCHE
| tenue | allure |
|---|---|
| `'ouvrier1931'` | casque rond « bouilli » noir à petit bord, chemise aux manches roulées, salopette à bavette et bretelles croisées, bottes. `variante` '0' chemise chambray, salopette denim, moustache ; '1' chemise brique, salopette de toile brune, peau foncée, barbe de 3 jours ; '2' chemise écrue, denim foncé, jeune roux à taches de rousseur, coup de soleil (sinon tirée de `graine`) |
| `'acrobate'` | le même homme (même `variante`) + baudrier : ceinture de sangle en relief à anneau d'acier, tours de cuisse |
| `'ingenieur1931'` | chemise blanche à manches longues, cravate bordeaux, gilet brun-gris, pantalon gris, chapeau mou beige, fine moustache, teint pâle (ajouter `lunettes` si voulu) |
`chapeau={false}` : tête nue. Coiffes seules : `<CasqueBouilli />`, `<ChapeauIngenieur />` (origine = dessous du bord).

## Gestes (`action=…`, images LOCALES ; `cles` pour recaler)
| action | pivot `at` | ce qu'il fait | clés, constantes, repères |
|---|---|---|---|
| `epongeFront` | pieds | plisse les yeux au soleil, soulève le casque (main opposée à `cote`), l'avant-bras `cote` (−1) balaie le front, secoue la sueur, remet le casque, halète ; gouttes en continu | `EPONGE_CLES {regarde 2, souleve 12, essuie 20, secoue 38, remet 50}`, `EPONGE_DUREE` 66 ; `tourne` à la fin |
| `sauteBottes` | pieds | saute d'une botte sur l'autre (écrasement/étirement, bras qui battent, fumée sous la semelle, « aïe », sueur) ; boucle | `SAUTE_PERIODE` 14 (option `periode`) |
| `pietine` | SURFACE du béton | marche sur place genoux hauts, chaque pied s'enfonce de `enfoncement` (défaut 0,08), éclaboussures grises, coups d'œil caméra (`tourne`) | `PIETINE_PAS` 10 (`periode`) |
| `joueGlace` | pieds | ouvre les bras, enlace un pain de glace DEBOUT devant lui et y colle la joue (tête tournée de 82° vers `cote`, défaut +1), yeux fermés, soupir, buée froide, petit frisson | `GLACE_CLES {approche 4, colle 14, decolle 1000}` ; `GLACE_JOUE {face 0,36 (z de la face du pain), largeur 0,56, haut 1,5}` = `PainGlace debout` posé sur un quai de 0,4 ; repère `joue`. Caméra du côté `cote` pour voir le visage |
| `grelotte` | pieds | bras croisés qui frottent, tremblement rapide, dents qui claquent, genoux serrés, buée ; boucle | — |
| `pouceLeve` | pieds | petit plongeon d'élan, pouce levé (main `cote`, +1) sur le côté, clin d'œil, rebond, étincelles | `POUCE_CLES {arme 4, leve 10, fin 48}` ; repère `pouce` |
| `montrePlan` | pieds | doigt levé (idée), déroule le plan devant sa poitrine (face vers +Z), le tend, deux tapes du doigt, fier. Plan DESSINÉ (bleu, barrage en colonnes) | `MONTRE_PLAN_CLES {idee 6, deroule 22, montre 34, tape 48}`, `MONTRE_PLAN_DUREE` 72 ; prise/repère `plan` |
| `dansBeton` | SURFACE du béton | enfoncé de `enfoncement` (défaut `BETON_ENFONCE.poitrine` 0,85 : épaules et haut de poitrine dehors), avant-bras posés, regarde autour (perplexe), hausse les épaules paumes au ciel (« bah »), mains sur le bord, se hisse, un genou sur le coffrage, se relève dehors, secoue une jambe (gouttes de béton), s'essuie les mains | `BETON_CLES {regarde 0, hausse 20, sort 44, enjambe 58, debout 72}`, `BETON_DUREE` 100 ; `BETON_ENFONCE {bord 0,5 (face intérieure du coffrage, +Z), bordY 0,06 (dessus du bord), finZ 0,95}` ; il FINIT à `cible` (défaut [0, 0,06, 0,95]) : pour enchaîner, déplacer `at` de `cible` |
| `suspenduCorde` | ANNEAU de la corde | assis sur la selle de corde (dessinée), mains sur les sangles, poussées de pied contre la paroi (il s'écarte puis revient, amorti), balancement latéral, regards (un coup d'œil vers le vide) | poussées aux `instants`, sinon `SUSP_PREMIER` 10 puis toutes les `SUSP_PERIODE` 80 (`periode`) ; amplitude `cible[2]` (défaut 0,85) ; repère/prise `anneau` |
| `marteauPiqueur` | ANNEAU | suspendu, marteau-piqueur à deux mains, pointe dans la paroi à hauteur de ventre ; fore `MARTEAU_FORE` 44 images sur `MARTEAU_PERIODE` 64 : vibrations, dents serrées, éclats de roche, poussière ; pauses : souffle, regarde (`tourne`) | repères `anneau`, `pointe` ; tuyau d'air qui pend |
| `allumeMeche` | ANNEAU | sort une allumette (main `cote`, −1), la frotte sur son casque, allume la mèche (grésille, fumée), pousse des deux pieds et part en se balançant de `ALLUME_ECART` 1,6 vers −`cote`, regarde le bâton par-dessus l'épaule (inquiet) ; au « boum » il rentre la tête puis rit | `ALLUME_CLES {sort 4, gratte 12, allume 22, pousse 34, loin 50, boum 70}`, `ALLUME_DUREE` 96 ; bâton à `DYNAMITE` [cote·0,28, …] (planté dans la paroi), il DISPARAÎT à `boum` : poser l'`Explosion` au repère `dynamite` ; repères `meche`, `anneau` |

### Suspendus : la géométrie
`at` = anneau au repos ; la planche est à `ACROBATE.planche` (−1,95) sous l'anneau ; **la paroi est le plan z = `ACROBATE.mur` (0,66) devant lui**. Le balancement déplace corps, selle et anneau : `const an = repereHumain('anneau', q)` puis `<Corde de={pointHaut} a={an} />` (même `q` que le `<Humain {...q} />`). Le visage se voit de profil ou de trois quarts : caméra sur le côté (entre lui et le vide), `tourne` vers elle. `SELLE {largeur 0,7, ecarteur 1,8, anneau 1,95}`.

### Dans le béton : la découpe
Pas de plan de coupe : c'est la couche du chapitre qui cache le corps. Poser une couche **opaque** dont le dessus est à `at.y` et le fond à `at.y − 1,5` (ses pieds sont à `at.y − enfoncement`, donc au-dessus du fond pour tout `enfoncement` ≤ 1,45) ; coffrage devant lui à `bord`. Un béton à 1,50 m pile lui arriverait au menton (tête de 0,64) : garder ~0,85 pour lire « jusqu'à la poitrine ».

## Objets (`src/blocs/hoover/objets/Outils.tsx`)
- `<Corde de a mou? ep? segments? />` : chanvre, flèche `mou` (défaut 0,015 de la longueur), `ep` 0,045 (vue large : 0,12).
- `<MarteauPiqueur tuyau? />` : origine = la pointe, +Y vers les poignées (`MARTEAU {pointe 0,2, corps 0,56, poignees 0,7, largeur 0,5}`).
- `<BatonDynamite meche={0…1 brûlée} allume f />` : origine = pied du bâton, +Y vers la mèche ; étincelles et fumée si `allume`.
- `<SelleCorde haut? />`, `<Allumette flamme f />`, `<PlanIngenieur ouvert={0…1} />` (`PLAN_ING` 0,66 × 0,46), `<Brin de a ep couleur />`, `<CasqueBouilli />`.

## Exemple (S04 : l'acrobate allume la mèche au mot « dynamite »)
```tsx
const t = motDe('L04', 'dynamite') - SHOTS.S04.from;
const cles = { sort: t - 30, gratte: t - 22, allume: t - 12, pousse: t, loin: t + 16, boum: t + 36 };
const q: QuiQuand = { f: l, action: 'allumeMeche', at: ANNEAU, yaw: 180, cles, graine: 'hs1' };
const an = repereHumain('anneau', q)!;
<Corde de={[an[0], 230, an[2]]} a={an} ep={0.06} />
<Humain {...q} tenue="acrobate" variante="0" tourne={-35} />
{l >= cles.boum ? <Explosion … position={repereHumain('dynamite', { ...q, f: cles.boum - 1 })!} /> : null}
```

## Limites connues
- Vérifié sur images fixes (2 passes + planche), pas en mouvement continu.
- `joueGlace` : de face, le bras qui enlace passe devant le bas du visage ; cadrer de trois quarts du côté `cote`. Le pain de glace n'est pas dessiné par le geste.
- `dansBeton` : les jambes traversent la planche du coffrage pendant l'enjambée (cachées si la caméra est au-dessus) ; aucun habit taché de béton.
- Suspendus : les sangles et le V de la selle passent devant le visage vu de dos ou de face ; la corde vient du chapitre. Le balancement est stylisé (période ~46 images), pas un vrai pendule de 200 m.
- `montrePlan` : le doigt levé de l'idée est sur le côté (main opposée à `cote`) ; le plan est petit en plan large.
