# Mondo guide — notice de la brique (pour les réalisateurs des chapitres)

Version contrôlée du 12/10 (13 h 25). Elle remplace les rapports précédents. Mondo se pose dans un `<Stage>` du kit, s'accroche à un pixel de l'écran, parle avec les lèvres calées sur la voix et tout le corps qui accompagne, pointe, tire, hausse, surgit. Tout est une fonction pure de l'image (ni `Math.random`, ni `Date`, ni `useFrame` ; aucun maillage n'est reconstruit : les pavés de la mascotte et leurs textures sont en cache). `npx tsc --noEmit -p .` passe.

Nouveautés du contrôle (rien n'est renommé, tout est facultatif) : `extraitVoix`, `imageMot`, `rangMot` ; `ecran.tailleMax` ; `G.surgir({ bord })` (ligne de coupe) ; `G.pointer({ grossit })` ; `zonesTouchees(pose, { sol })` et la faute `'enterre'` ; `pose.coupe`. Deux défauts corrigés sans changer l'API : le saut de Mondo pendant un panoramique vif, et le pointage qui visait à côté.

## Fichiers
- `src/blocs/marque/guide/` : `MondoGuide.tsx` (composant), `pose.ts` (`poseMondoGuide`, `zonesTouchees`), `ecran.ts` (`ancreEcran`, retard élastique), `levres.ts` (`bouchesVoix`, `extraitVoix`, `imageMot`), `gestes.ts` (`G`, `pointerVers`), `lumiere.ts` (`LUMIERE_MONDO`), `enveloppes.json` + `outils/enveloppes.py` (niveau sonore des 11 phrases), `index.ts`.
- `src/blocs/marque/index.ts` : lignes d'export ajoutées à la fin, rien d'autre.
- `src/blocs/pyramide/tests/TestMondo.tsx` : composition `PyramideTestMondo` (300 images) et sa variante « realisateur ».

## Import (depuis `src/blocs/pyramide/chapitres/Cn.tsx`)
```ts
import { MondoGuide, poseMondoGuide, GESTES as G, LUMIERE_MONDO, extraitVoix, imageMot, zonesTouchees, ancreEcran, bouchesVoix, pointerVers, avanceCorde, imagesTapes } from '../../marque';
import type { MondoGuideProps, PoseMondo, Geste, LigneVoix, LumiereMondo, ZoneInterdite } from '../../marque';
```
Aussi exportés : `versEcran`, `repereCam`, `retardEcran`, `profondeurNette`, `DIAMETRE_MONDO` (1,5), `rangMot`, `energieVoix`, `syllabes`, `tracerBouches`, `enveloppeDe`, `dureeTraction`, `BANDE_SOUS_TITRES`, `COIN_FILIGRANE` ; types `PlaceEcran`, `PlaceMonde`, `AncreEcran`, `MesureEcran`, `RepereCam`, `MotVoix`, `OptionsBouches`, `Syllabe`, `Apport`, `Contexte`, `CibleLune`, `Pointage`.

## Exemple (S01)
```tsx
const L01 = ligne('L01');
const propsMondo = (f: number): MondoGuideProps => ({
  f,                                   // image GLOBALE (même base que camAt, VOIX, motDe)
  cam: camAt,                          // la FONCTION caméra du plan (f) => Cam : nécessaire au retard élastique
  depuis: SHOTS.S01.from,              // première image du plan : TOUJOURS la donner (le retard ignore la caméra d'avant la coupe)
  ecran: { x: 230, y: 860, largeur: 216, sol: Y_DESSUS_RANGEE, tailleMax: 0.9 },
  voix: L01,                           // lèvres + corps qui accompagne la parole
  lumiere: LUMIERE_MONDO.desert,
  gestes: [
    G.pointer({ a: imageMot(L01, 'bloc') - 2, fin: IMPACT + 1, cible: LOGEMENT }),   // LOGEMENT : V3 monde
    G.rebondir({ a: IMPACT }),         // surpris 7 images, joie 20 images, la lune sursaute
  ],
});
// dans le <Stage> : <MondoGuide {...propsMondo(f)} />
// accrocher quelque chose à lui : const pose = poseMondoGuide(propsMondo(f)); pose.lune (V3 monde)
// contrôle : zonesTouchees(pose, { sol: Y_DESSUS_RANGEE }) doit rester [] sur toutes les images du plan
```
`imageMot(L01, 'bloc')` vaut `motDe('L01', 'bloc')` de `timing.ts` ; les deux se mélangent sans souci.

## `<MondoGuide>` : props (type `MondoGuideProps`)
| prop | type | défaut | rôle |
|---|---|---|---|
| `f` | `number` | requis | image courante ; même base de temps que `cam(f)`, que `voix.from` et que les instants des gestes (image globale) |
| `cam` | `Cam \| ((f:number)=>Cam)` | requis | la caméra du plan. Donner la FONCTION pour avoir le retard élastique ; un `Cam` seul = accroche rigide |
| `ecran` | `{ x, y, largeur, distance?, taille?, sol?, tailleMax? }` | — | accroche à l'écran : centre du corps au pixel (x, y), diamètre `largeur` px. `distance` = profondeur le long de l'axe caméra, en blocs (défaut : la mise au point `cam.focus ?? dist(pos, target)`, Mondo net comme le sujet). `taille` (1 = 1,5 bloc) à la place de `distance` : taille monde fixe, la profondeur en découle. `sol` = y monde du décor sous lui : la profondeur est raccourcie pour qu'il flotte juste au-dessus. `tailleMax` = taille monde maximale : au-delà (grand recul), il reste près de la caméra, devant tout, au lieu de grossir et de partir au loin avec la mise au point. `sol` et `tailleMax` sont sans effet avec `taille` |
| `monde` | `{ at: V3, taille?: number }` | — | OU pose libre : `at` = CENTRE du corps (pas le sol), `taille` 1 = 1,5 bloc de diamètre |
| `retard` | `number` | 1 | 0 = collé à l'écran ; 1 = il traîne derrière la caméra (plafonné à 30 % de sa largeur), revient en dépassant un peu ; il penche du côté où il traîne, la lune traîne un peu plus |
| `depuis` | `number` | −∞ | première image du plan |
| `voix` | `LigneVoix \| LigneVoix[]` | — | `ligne('L01')` de `timing.ts` tel quel (champs lus : `from`, `mots`, `fichier`, `duree_s`) ; un morceau de phrase : `extraitVoix(...)` |
| `verve` | `number` | 1 | il parle avec tout le corps : à chaque syllabe accentuée il se tasse (2 images avant), s'étire de 6,5 %, sautille de 5,5 % de son diamètre, hoche de 5° et penche de 5,5° d'un côté puis de l'autre. 0 = lèvres seules |
| `gestes` | `Geste[]` | `[]` | voir plus bas ; écrasements, rotations et déplacements s'additionnent ; pour l'expression, le regard et la lune, le DERNIER geste actif de la liste gagne |
| `expression` | `Expression` | `'neutre'` | expression de fond |
| `regard` | `[Cran, Cran]` | — | regard de fond ; sans lui : il nous regarde quand il parle, regard « de vie » sinon |
| `parole` | `0\|1\|2\|3` | — | bouche imposée (sinon celle de `voix`) |
| `lumiere` | `LumiereMondo` | `LUMIERE_MONDO.desert` | `.desert` (DESERT_AUBE, DESERT_JOUR), `.soir` (DESERT_SOIR, DESERT_CREPUSCULE), `.studio` (labo), `.brut` (aucune correction). Réglage FIXE par plan : ne pas l'animer |
| `ombre` | `boolean` | `true` | il projette son ombre sur le décor (il reçoit toujours celles du décor) |
| `visible` | `boolean` | `true` | |
| `faceCamera` | `number` | 0,6 | à quel point il lève le visage vers une caméra en plongée |
| `tourMax` | `number` | 52 | plafond doux (degrés) du lacet des gestes : il ne se montre jamais de profil |
| `luneDegagee` | `boolean` | `true` | la lune contourne le corps vu de la caméra (elle ne passe jamais devant le visage entre deux gestes) |
| `graine`, `W`, `H` | | `'mondo'`, 1080, 1920 | |

## Voix : morceau de phrase et calage sur un mot
- `extraitVoix(ligne, de, a?): LigneVoix` : Mondo ne dit que les mots `de` → `a` compris (le reste est dit hors champ : bouche de l'expression, pas de balancement). `de` / `a` : un rang dans `ligne.mots`, un fragment de texte, ou `[fragment, occurrence]`. Sans `a` : jusqu'à la fin. Résultat en cache (même objet à chaque image) : on peut l'appeler dans le rendu. `voix={extraitVoix(ligne('L11'), ['On', 1])}` = « On en débat encore. »
- `imageMot(ligne, q, fin = false, fps = 30): number` : image (base de `ligne.from`) où commence le mot `q` (`fin: true` : où il finit). Le mot ENTIER est cherché d'abord : `imageMot(ligne('L11'), ['On', 1])` donne bien le second « On » (`motDe('L11', 'On', 1)` tombe sur « montaient », qui contient « on »).
- `rangMot(ligne, q, depuis = 0): number` : le rang du mot.
- `bouchesVoix(lignes, opts?): (f) => 0 | 1 | 2 | 3 | undefined` : 0 fermée, 1 entrouverte, 2 ouverte, 3 « o » ; `undefined` hors de la phrase et au milieu d'un silence de 9 images ou plus. Une ouverture par syllabe estimée, bouche ronde sur o / ou / au / on / u / eu, fermeture d'une image sur p, b, m, bouche une image en avance sur le son ; si `enveloppes.json` contient la phrase (les 11 phrases actuelles), les syllabes sont recalées sur les images où l'on entend la voix. `opts` : `{ avance?: 1, enveloppe?: number[] | false, fps?: 30 }`. `MondoGuide` l'appelle tout seul avec `voix`. `tracerBouches(ligne)` : une ligne de texte, un caractère par image, pour contrôler.
- **Si la voix est refaite** : relancer `python src/blocs/marque/guide/outils/enveloppes.py pyramide` ; sinon l'enveloppe périmée est ignorée (durée différente) et les lèvres retombent sur le seul minutage des mots (± 0,1 s).

## `poseMondoGuide(props): PoseMondo` (mêmes props)
`lune: V3` (centre de la lune dans le MONDE : y attacher la corde), `luneCote` (blocs), `centre: V3`, `taille`, `diametre`, `ecran: { x, y, largeur }` (où il est vraiment à l'image), `luneEcran: { x, y, cote }` (px), `visible`, `parle`, `expression`, `regard`, `X/Y/Z` (son repère), `coupe: { normale, constante } | null` (plan de coupe posé par `G.surgir({ bord })`).

## `zonesTouchees(pose, opts?): ZoneInterdite[]`
Zones interdites touchées par le corps ou la lune à cette image : `'sousTitres'` (bande y 1180-1420), `'filigrane'` (x 689-965, y 110-220 : la zone du filigrane plus 25 px d'air), `'horsCadre'` (corps coupé de plus d'un quart), `'enterre'` (seulement si `opts.sol` est donné : le bas du corps passe sous cette hauteur). Tableau vide = tout va bien. `opts` : `{ sousTitres?: false (moment sans voix), sol?: number, W?, H? }`. Ce qui est sous la ligne de coupe d'un `G.surgir` n'est pas compté. À passer sur toutes les images du plan.

## `ancreEcran(cam, x, y, mesure?, W = 1080, H = 1920): AncreEcran`
`mesure` : un nombre = profondeur en blocs ; ou `{ largeur }` (profondeur = mise au point), `{ largeur, distance }`, `{ largeur, taille }`. Renvoie `{ centre: V3, distance, pxParBloc, taille, largeur, lacet, elevation, repere }` (`lacet` = degrés pour tourner un personnage du kit vers la caméra). `versEcran(cam, p) → { x, y, profondeur }` fait l'inverse. Usage typique : `ancreEcran(cam(debut), x, y, placeEcran).centre` pour savoir où Mondo sera dans le monde et y placer une prise de corde.

## `pointerVers(cible: V3, centre: V3, opts?: { taille?, cam?, portee?, W?, H? }): Pointage`
Géométrie seule : `{ lune: V3 (monde), luneAt: V3 (pixels-planète), dir, vise, regard: [Cran, Cran], lacet, tangage, roulis, distance }`. Avec `cam`, la lune se place sur la droite qui joint, À L'IMAGE, Mondo à sa cible (écart mesuré : 1° sur le plan A, 4° au plus pendant le panoramique du plan B).

## Les gestes (`GESTES`, à importer « as G »)
Instants en images globales. `a` = l'instant calé sur le mot ; `debut` / `fin` = geste tenu.
| geste | paramètres | ce qu'il fait, et son minutage |
|---|---|---|
| `G.pointer` | `{ a, fin, cible: V3, fleche?, portee?, elan? = 5, grossit? = 1.35, expression? }` | yeux d'abord, élan de 5 images AVANT `a`, la lune part à `a`, en place à `a + 5` (dépassement), rentre de `fin` à `fin + 11`. Elle grossit de 35 % tant qu'elle désigne. `fleche: true` : elle part plus loin, très étirée, et tire le corps (S07). `portee` en rayons de Mondo (2,3 ; flèche 2,7) |
| `G.rebondir` | `{ a, force? = 1, surprise? = 7, joie? = 20 }` | `a` = impact : écrasé de 20 %, soulevé, surpris puis joie (joues), la lune sursaute 2 images après |
| `G.sursauter` | `{ a, force?, duree? = 12, expression? = 'surpris' \| null }` | étirement de 22 %, petit bond, la lune bondit |
| `G.demiTour` | `{ a, retour?, angle? = 70, elan? = 5, duree? = 7 }` | se tasse 5 images avant `a`, pivote en 7 images en clignant ; `retour` = image où il se retourne vers nous. Angle + = vers la droite de l'écran |
| `G.pencher` | `{ debut, fin, vers?: V3, angle? = 26, avance? = 0.12, regard?, expression? }` | petit recul, bascule vers `vers` (ou vers l'avant) en 8 images, regard vers le bas |
| `G.surgir` | `{ a, de? = [0, -1.25, 0], coucou? = true, bord?: V3 \| [V3, V3], expression? }` | caché avant ; coup d'œil de `a − 12` à `a − 3` (seuls les yeux dépassent, il regarde à gauche puis à droite), jaillit à `a`, calé à `a + 8`. `coucou: false` : départ à `a − 6`. `de` en diamètres. `bord` = un point (ou deux) de l'arête derrière laquelle il se cache : tout ce qui est sous cette ligne À L'IMAGE est coupé (corps, lune, ombre), jusqu'à `a + 26`. Voir la recette S11 |
| `G.tirer` | `{ debut, fin, prise: V3, coups: number[], course? = 0.5, vers?: V3, effort? = 1 }` | la lune saisit la corde en `prise` (en place à `debut − 1`) ; à chaque coup : élan 3 images, traction de `course` blocs le long de `vers` en 4 (effort 0) à 10 images (effort 1), tenue 2, reprise 5. Effort 1 : étiré de 20 %, sourcils sérieux, joues rouges, yeux serrés au plus fort, lune qui tremble. `effort` et `course` acceptent un tableau (un par coup). Deux cordes = deux `G.tirer` à la suite |
| `G.basculer` | `{ a, vers?: V3, force? = 1 }` | part à la renverse (43°) vers `vers`, vacille (images `a + 4` à `a + 13`), surpris 12 images, se rattrape en dépassant, fini à `a + 24` |
| `G.balancer` | `{ debut, milieu, fin, cote? = -1, expression? }` | « deux avis » : lune à plat d'un côté à `debut`, passe par-dessus la tête, de l'autre côté à `milieu + 3` ; corps et regard suivent |
| `G.hausser` | `{ a, fin, expression? = 'inquiet' \| null, cote? = 1 }` | la lune monte à plat au-dessus de lui (en place à `a + 4`), le corps s'étire puis retombe, tête penchée. À mettre APRÈS `G.balancer` dans la liste pour enchaîner. `cote: -1` : la lune monte à gauche |
| `G.tapoter` | `{ debut, cible: V3, coups? = 3, periode? = 5, hauteur? = 0.3 }` | contacts aux images `imagesTapes(debut, coups, periode)` |
| `G.menton` | `{ debut, fin, cote? = 1 }` | la lune sous le menton, tête penchée |
| `G.hocher` | `{ a, fois? = 2, periode? = 7, amplitude? = 13 }` | hochements |
| `G.regarder` | `{ debut, fin, vers: V3 \| [Cran, Cran], tete? = 1 }` | regard (et un peu la tête) vers un point du monde ou une direction |
| `G.exprimer` | `{ debut, fin, expression?, joues?, paupiere?, regard? }` | expression imposée, petit rebond au changement |
| `G.clin` | `{ a, duree? = 11 }` | clin d'œil, tête penchée, la lune sursaute |

Corde : `avanceCorde(f, coups, effort): number[]` donne, coup par coup, de 0 à 1, ce que la charge a avancé (elle ne recule pas quand la lune reprend la corde) : `xTraineau = x0 + somme(avance[i] × cran[i])`. Tracer la corde du crochet du traîneau à `poseMondoGuide(props).lune` tant que `f` est entre `debut` et `fin` du `G.tirer`.

## Recettes par plan (toutes essayées dans le test)
- **S01** (plan A) : l'exemple ci-dessus. `sol` = dessus de la rangée ; `tailleMax: 0.9` pour le recul (sans lui, sa taille monde passe de 0,4 à 1,1 et plus, et il part au loin avec la mise au point). Si son ombre tombe sur le sujet pendant le recul : `ombre: false`.
- **S07** (plan B) : `ecran: { x: 262, y: 575, largeur: 250, distance: D }` avec D plus grande que la distance du bord de la fosse (caméra plus basse que le bord : le vrai décor le cache) ; `G.surgir({ a: motDe('L07','Alors') - 2, de: [0, -1.45, 0] })`, `expression: 'curieux'` jusqu'à « Une », `G.menton({ debut: motDe('L07','rythme'), fin: motDe('L07','Une') - 6 })`, `G.demiTour({ a: motDe('L07','Une') - 1, retour: motDe('L07','juste') + 1, angle: 50 })`, `G.pointer({ a: motDe('L07','Une') + 1, fin: motDe('L07','juste') - 2, cible: PYRAMIDE, fleche: true })`, puis `G.exprimer({ …, expression: 'joie' })` et `G.hocher({ a: motDe('L07','côté') })`. Faire partir le panoramique 2 images après la lune (`motDe('L07','Une') + 3`). Mettre `ombre: false` : au soir son ombre tombe en grand disque gris sur la pyramide (visible sur `cles/228_B_hoche.png`).
- **S08** (plan D, voir `propsD` dans le test) : `lumiere: LUMIERE_MONDO.studio`, `ecran: { x: 600, y: 590, largeur: 340, distance: 9.4 }`. Un `G.tirer` à sec dès la coupe (`debut: plan.from - 8`, un seul coup à `plan.from + 4`, `effort: 1`, `fin: imageMot(L08,'mouillant') - 2`), `G.tapoter({ debut: imageMot(L08,'mouillant') + 4, cible: SABLE_MOUILLE })` (gouttes aux `imagesTapes`), un second `G.tirer` sur l'autre corde (`debut: imageMot(L08,"l'effort") - 3`, coup à `imageMot(L08,'divisé') + 1`, `effort: 0`, `course: 0.55`), `G.basculer({ a: coup + 2 })`, `G.exprimer({ debut: imageMot(L08,'deux'), …, expression: 'joie' })`, `G.clin({ a: imageMot(L08,'environ') + 2 })`. Les prises se placent sous lui, à sa gauche, à partir de `ancreEcran(cam(plan.from), x, y, placeEcran).centre` ; `vers` = du crochet vers la prise.
- **S11** (plan E, voir `propsE`) : `voix: extraitVoix(L11, ['On', 1])`. Le placer DEVANT la rangée (`ecran.distance` un peu plus petite que celle de l'arête) et donner `G.surgir({ a: imageMot(L11,'montaient') + 1, de: [0, -1.5, 0], bord: [A, B] })`, A et B étant deux points de l'arête haute de la rangée : il monte « de derrière » elle sans jamais entrer dans la pierre. Puis `G.pencher({ debut: a + 8, fin: imageMot(L11,['On',1]) - 4, vers: LOGEMENT, expression: 'inquiet' })`, `G.balancer({ debut: imageMot(L11,['On',1]), milieu: imageMot(L11,'débat'), fin: imageMot(L11,'encore') })`, `G.hausser({ a: imageMot(L11,'encore'), fin: imageMot(L11,'encore',true) + 5 })`, `G.sursauter({ a: image du « ? », force: 0.7, duree: 8 })`, `G.pencher({ debut: fin du haussement + 4, fin: après la fin du plan, vers: LOGEMENT, expression: 'curieux' })`. La lune du haussement monte jusqu'à 0,9 diamètre au-dessus du centre et 0,35 à droite : garder le centre de Mondo à plus de 220 + 1,05 × sa largeur px du haut, ou `cote: -1`.

## Images de contrôle (`out/blocs/pyramide/mondo/`)
- `mondo_test.mp4` (300 images : A = S01, B = S07, C = corde et « deux avis » condensés) et `mondo_realisateur.mp4` (222 images : D = S08 entier, E = fin de S11, au vrai minutage de la voix).
- `planche.png`, `planche_realisateur.png` (vue d'ensemble, 1 image sur 6) ; `planche_A.png`, `planche_B.png`, `planche_C.png`, `planche_D_S08.png`, `planche_E_S11.png` (serré sur Mondo, 1 image sur 2 ou 3) ; `planche_B_panoramique.png` (les 42 images du panoramique, une à une).
- `cles/*.png` : 27 images pleine taille (les 12 de la variante commencent par `R`) ; `telephone.png`, `telephone_realisateur.png` (8 images à 390 px de large).
- `marque_controle_12_10.png` (fin de marque et filigrane : rendu d'aujourd'hui à côté de la référence du 10/10), `controle2/` (les 4 images de la preuve « au pixel près », voir plus bas).
- `iterations/` : `iter9` (état reçu), `iter10` à `iter12` (mes étapes) ; `lumiere_avant_apres.png`, `variante_gestes.png` datent de la livraison (non refaits).
- Refaire : `npx remotion render src/index.ts PyramideTestMondo out/blocs/pyramide/mondo/mondo_test.mp4 --gl=angle --concurrency=2 --log=error` (50 s), la même avec `--frames=0-221 --props='{"variante":"realisateur"}'` vers `mondo_realisateur.mp4`, puis `sh planches.sh` dans le dossier. Autres options : `'{"guides":false}'`, `'{"lumiere":"brut"}'`, `'{"variante":"tapote"}'`, `'{"variante":"fin","guides":false}'`.

## Limites connues
- **Profondeur de champ** : avec `cam.bokeh` > 0, Mondo est flou s'il s'écarte de la mise au point (`sol`, `tailleMax` et `taille` le rapprochent de la caméra). Garder le bokeh à 1 ou moins quand il est à l'image, ou régler `cam.focus` entre lui et le sujet.
- **Ombre** : il projette une vraie ombre. Sur une table ou une rangée toute proche elle l'ancre dans la scène (S08) ; au soleil rasant elle tombe loin, en grand disque, parfois sur le sujet (S07) : `ombre: false`.
- `sol` ne connaît qu'une hauteur : il n'empêche pas d'entrer dans un mur. Contrôler avec `zonesTouchees(pose, { sol })` et sur une image.
- `G.surgir({ bord })` : la coupe cesse à `a + 26` ; sa place finale doit dépasser entièrement l'arête à l'image, sinon son bas réapparaît d'un coup. Sans `bord`, derrière une arête vue d'au-dessus, il sort du sol comme une taupe.
- Sans `depuis`, une coupe de caméra peut le décaler de 70 px pendant une dizaine d'images.
- Sa lumière propre le rend plus plat qu'un objet du décor : c'est le prix du bleu juste (215 à 216° mesurés sous les trois lumières, pour 220° à la marque).
- De profil il ressemble à un cylindre : le lacet des gestes est plafonné à 52° (`tourMax`).
- `G.tirer` ne dessine pas la corde ; `zonesTouchees` raisonne en boîtes et ne sait pas si Mondo masque le SUJET du plan.
- Le balancement de la parole (`verve`) s'ajoute aux gestes : sur un geste déjà ample, baisser `verve` à 0,5 si l'ensemble paraît agité.
- Amplitudes réglées sur les petits décors du test, jamais dans un vrai plan : à ajuster au cadrage.

## Contrôle

**Note : 7,5 / 10 à la réception, 8,5 / 10 après corrections.** L'état reçu se rendait à l'identique (fichier de même taille, à l'octet près, que le rendu de l'auteur) et tenait ses promesses sur la lumière, les lèvres et la vie des gestes ; il avait un vrai défaut d'ancrage et deux trous d'API pour S11.

Ce que j'ai vérifié, et le résultat :
- **Bleu et visage** : mesuré sur mes rendus, médiane de la mer du visage #0064F1 (aube), #0A68ED (soir), #0058E0 (studio), teinte 215 à 216°. Visage lisible à 216 px et à taille téléphone. Confirmé.
- **Lèvres** : tracé image par image des 4 phrases contre les mots de `voix.json` et contre le niveau sonore des `.wav` : bouche fermée dans chaque silence, ouverte sur chaque paquet de son, bouche ronde sur « bloc », « posé », « comment », « On ». Confirmé sur le tracé, PAS à l'oreille (je n'ai pas écouté le rendu avec le son).
- **Ancrage** : stable pendant le recul du plan A (traîne d'une trentaine de px au plus, largeur constante). Pendant le panoramique du plan B, **Mondo sautait de 59 px en une image** (image 204) : le retard ignorait les images où le décor glissait de plus de 238 px, puis les reprenait d'un coup. Corrigé (plafond doux par image, fondu au lieu d'un seuil) : plus aucun à-coup, l'accélération de l'ancre ne dépasse pas 9,6 px par image² sur tout le plan.
- **Pointage** : la lune visait 11° trop bas sur le plan A (direction prise dans le monde, faussée par la plongée). Corrigé : droite Mondo → cible prise à l'image ; écart 1°. Lune grossie de 35 % pendant qu'elle désigne (elle se perdait, grise sur le calcaire).
- **Fin de marque et filigrane** : aucun fichier de `marque/c/`, ni `FinDeVideo.tsx`, ni `Filigrane.tsx` n'a changé depuis le 10/10 (dates des fichiers). Preuve ajoutée : la fin de marque rendue PAR-DESSUS un plan où Mondo guide est monté est identique au bit près à `MarqueTest` (images 130 et 148) : la lumière propre du guide ne déteint pas sur la mascotte de la marque. Les écarts avec la vidéo de référence du 10/10 (12 h 16) viennent des retouches de `FinDeVideo.tsx` (13 h 27) et de `Filigrane.tsx` (13 h 34) faites ce jour-là, après cette vidéo.
- **Exports imposés** (`MondoGuide`, `bouchesVoix`, `pointerVers`, `ancreEcran`) : présents. Aucun chapitre n'importait encore la brique.
- **Usage « comme un réalisateur »** : S08 entier et la fin de S11 écrits dans le test au vrai minutage. S08 passait avec l'API reçue. S11 a montré trois manques, comblés : dire un morceau de phrase (`extraitVoix`), viser le second « On » (`imageMot`), et surgir de derrière la rangée quand la caméra plonge (Mondo sortait à moitié de la pierre : `bord`, plus la faute `'enterre'`). `tailleMax` ajouté pour le recul de S01.
- Zones interdites : aucune sur les 300 images du test ni sur les 222 de la variante.

Ce qui reste faible, et comment le contourner :
- Il fait un peu « autocollant » (peu d'écart entre flanc éclairé et flanc à l'ombre). On peut passer un `LumiereMondo` à soi, par exemple `{ ...LUMIERE_MONDO.desert, propre: 0.9 }` : plus de relief, bleu un peu moins franc. À juger sur une image, réglage fixe par plan.
- La lune reste petite (5 % de la largeur à 20 % de corps) : monter `grossit` à 1,6 ou `largeur` à 250 si le geste est le sujet du plan.
- Le haussement d'épaules se lit surtout par les sourcils « inquiet » ; le tenir au moins 12 images.
- Les lèvres n'ont pas été jugées à l'oreille : à écouter sur le premier assemblage ; si elles paraissent en retard, `bouchesVoix` accepte `avance` mais `MondoGuide` utilise 1 image d'avance (pas de prop pour le changer).
- Pendant mon contrôle, `src/blocs/pyramide/tests/TestPlateau.tsx` (pas à moi) a cassé la compilation quelques minutes vers 13 h 10 ; revenu de lui-même, rien corrigé de mon côté.
