# Notice « persos Chicago » : les gens de 1860 et la mule embourbée (vidéo 8)

Extension de l'humain et de la mule, sans rien renommer. Les vidéos 1 à 7 se rendent comme avant. Ajouts dans d'autres fichiers : les types (`ouvrier.ts` : `ActionChicago` ; `textures.ts` : `TenueChicago`, palette, détails du visage), les lignes de branchement dans `Humain.tsx` et dans `Mule.tsx` (prop `geste`, repère `palonnier`).

## Fichiers
- **Importer depuis `src/blocs/persos/Humain.tsx`** (`Humain`, `priseHumain`, `mainsHumain`, `repereHumain`, les constantes ci-dessous, `Rondin`) et `src/blocs/persos/Mule.tsx`.
- `humain/chicago.ts` (13 gestes), `humain/chicagoTextures.ts` (habits, visages), `humain/chicagoTenue.tsx` (coiffes, moustache, basques, tablier, jupe, accessoires, `Rondin`), `mule/chicago.ts`.
- Banc d'essai : `src/blocs/chicago/tests/TestPersos.tsx` (`ChicagoTestPersos`, 300 images). Pour un essai seul : props `{"essai":"rangee"}` (tenues, tenues2…4, barre, rangee, glisse, rondin, siffle, the, perron, gratte, descend, famille, mouchoir, planteur, balaie, mule, muletire). Planche : `out/blocs/chicago/persos/planche.png`. Script `stills.mjs` dans le même dossier (`node out/blocs/chicago/persos/stills.mjs <dossier> essai:image …`).

## Tenues (`tenue=…`) : 1,9 de haut, regarde +Z, +X = sa main GAUCHE
| tenue | allure |
|---|---|
| `'ouvrier1860'` | casquette plate, chemise claire aux manches roulées (avant-bras nus), bretelles, pantalon brun, bottes. `variante` '0' à '3' (sinon tirée de `graine`) : 0 moustache, chemise écrue ; 1 peau foncée, barbe noire, chemise bleue ; 2 jeune roux à taches de rousseur, chemise rayée ; 3 gros favoris, chemise grise. La casquette change avec la variante |
| `'contremaitre'` | melon brun, grosse moustache en relief, gilet vert, chaîne de montre |
| `'client'` | haut-de-forme noir à ruban bordeaux, redingote bordeaux à basques, gilet crème, lavallière, favoris, pantalon rayé |
| `'pere'` / `'mere'` / `'enfant'` | père barbu en veste brune ; mère en robe prune longue (jupe qui suit la pose : drapée des genoux quand elle est assise), chignon ; enfant blond, bretelles rouges, culottes courtes, **grosse tête automatique** (`TETE_ENFANT` 1,22) : à rendre avec `taille={0.6}` |
| `'passant'` | chapeau mou gris, long manteau vert-de-gris, teint verdâtre, cernes |
| `'commis'` | cheveux gominés, chemise rayée bleue, brassard rouge, gilet noir, long tablier blanc |
`chapeau={false}` : tête nue. Expressions utiles : `flegme` (impassible), `perplexe`, `effort`, `gonfle`, `joie`, `ravi`, `plisse`.

## Gestes (`action=…`, images LOCALES, enchaînables par `sequence`)
| action | ce qu'il fait | clés et constantes | prises (`priseHumain`) et repères |
|---|---|---|---|
| `pousseBarre` | tient la barre, s'arme (se tasse, inspire), pousse d'un cran (fente en avant, effort, joues), souffle, puis content. `cote` = côté de l'axe (+1 à sa gauche) ; `appuiY` = hauteur de la barre au-dessus de son sol (défaut `BARRE.y` 0,85) ; `retard` pour décaler un peu chacun | `POUSSE_B_CLES {arme 10, pousse 20, fin 32, retour 44}`, `BARRE_CRAN` 36° ; **`tourBarre(f, cles, cote)`** = angle (radians) dont la barre a tourné : à AJOUTER au `tour` du vérin ; **`placeBarre(axe, tour, cote, bout)`** → `{ at, yaw }` de l'ouvrier | `barre` (main à `PRISE_BARRE_MAIN` 0,65 de l'axe), repères `axe`, `barreG`, `barreD` |
| `glisseVerin` | à genoux (genoux fixes), pousse le vérin sous la poutre, deux tapes dessus, s'assied sur ses talons, s'essuie le front, lève les yeux | `GLISSE_V_CLES {glisse 12, cale 26, regarde 40}`, `VERIN_GLISSE` (z de 0,42 à 0,8 devant lui ; option `cible`) | `verin` = centre du DESSOUS du vérin |
| `porteRondin` | rondin sur l'épaule `cote`, la main posée dessus, pas lourds ; `meneur` = celui de devant (l'autre souffle). AVANCE | `RONDIN_VITESSE`, **`placeRondin(avant, RONDIN_ECART)`** → place de celui de derrière | `rondin` (au-dessus de l'épaule) : `<Rondin de={prise avant} a={prise arrière} />` (Ø 0,4, dépasse de 0,55) |
| `siffle` | sifflet à la bouche (main `cote`, −1 = droite), inspire, l'autre bras se lève, coup de sifflet (joues, tremblement, chapeau qui saute, souffle), le bras s'abat vers l'avant | `SIFFLE_CLES {porte 4, inspire 10, siffle 20, fin 46}` | `sifflet` (dessiné) |
| `assisThe` | assis, impassible, lit le journal (les yeux balaient les lignes), sirote son thé (main `cote`, −1), la tasse ne tremble jamais, elle fume | gorgées à `instants` (sinon `THE_PREMIER` 24 puis toutes les `THE_PERIODE` 84) ; `tasseRepos(cote, y)` | `tasse`, `soucoupe`, `journal` (dessinés) |
| `sortPerron` | marche (canne main `cote`, +1) jusqu'à `arret`, puis baisse les yeux sur l'escalier : surpris puis perplexe ; `tourne` vers la caméra à la fin. AVANCE jusqu'à l'arrêt | `PERRON_CLES {arret 28, regarde 36}`, `PERRON_VITESSE` | `canne` |
| `gratteTete` | la main `cote` (−1) soulève le chapeau et se gratte, l'autre sur la canne ; perplexe, puis regard caméra (`tourne`) | `GRATTE_CLES {leve 6, gratte 14, fin 72}` | `canne` |
| `descendMarche` | tâte le vide du pied, bat des bras, saute, atterrit (écrasement, chapeau qui saute, poussière), lève les yeux vers la marche. `at` = bord de la marche du haut ; il finit à `at + cible` | `DESCEND_CLES {tate 6, hesite 22, saute 38, atterrit 46}`, `DESCEND_CIBLE` [0, −0,41, 0,42] (option `cible`) | `canne` |
| `mange` | assis, cuillère de l'assiette à la bouche (main `cote`, −1), mâche, content | bouchées à `instants` (sinon `MANGE_PREMIER` 14 / `MANGE_PERIODE` 44) ; `assietteDevant(y)` | `cuillere`, `assiette` (dessinées) |
| `leveVerre` | assis, lève le verre (« santé ! »), trinque, boit, le repose (main `cote`, +1) | `VERRE_CLES {leve 8, trinque 18, boit 32, pose 52}` | `verre`, `assiette` |
| `coucou` | se tourne vers la caméra (`tourne`, défaut 30) et fait coucou de la main `cote` (+1) en sautillant ; `assis={false}` = debout | `COUCOU_CLES {leve 4}` | |
| `marcheMouchoir` | marche voûtée, mouchoir sur le nez (main `cote`, −1), yeux plissés ; à `evite` fait un écart avec un petit saut puis revient. AVANCE | `EVITE_CLES {evite 24}`, écart = `cible[0]` (défaut `EVITE_ECART` 0,55, > 0 vers sa gauche), `MOUCHOIR_VITESSE` | `mouchoir` |
| `balaie` | balaie devant lui en sifflotant (aller-retour), poussière, coups d'œil caméra | `BALAI_PERIODE` 28, `BALAI` | `balai` (origine = bas de la brosse, +Y le long du manche) |
| planteur | geste `plantePancarte` de la vidéo 5 avec `cible={PLANTE_BOUE_CIBLE(cote)}` (pointe au ras de la boue) | `PLANTE_CLES` | `pancarte` (origine = la pointe) |

Assis (`assisThe`, `mange`, `leveVerre`, `coucou`) : `at` = sol sous le bord avant de l'assise ; assise à `CHAISE.y` 0,3 (bassin 0,22 derrière `at`) ; dessus de table à `TABLE.y` 0,66 (option `appuiY`), bord de table à 0,12 devant `at`. Enfant : `taille` 0,6 sur une chaise rehaussée de 0,3 (`at.y` = 0,3) et `appuiY = (hauteur de table − 0,3) / 0,6`. Tous les gestes donnent `mainG`, `mainD`, `bouche` ; `mainsHumain(q)` marche partout.

## Exemple (S08 : la rangée qui pousse au mot « tour »)
```tsx
const tPousse = motDe('L08', 'tour') - SHOTS.S08.from;
const cles = { arme: tPousse - 10, pousse: tPousse, fin: tPousse + 12, retour: tPousse + 24 };
const pl = placeBarre(axeVerin, tour0, 1);                       // tour0 = tour du vérin avant la poussée
<Verin tour={tour0 + tourBarre(l, cles, 1)} … />
<Humain f={l} action="pousseBarre" tenue="ouvrier1860" variante="2" at={pl.at} yaw={pl.yaw} cles={cles} appuiY={hBarre} retard={1} graine="r3" />
```

## La mule (`<Mule geste=… />`, `action` reste celui d'avant)
- `geste="embourbee"` : le pivot `at` est à la SURFACE de la boue, le corps est enfoncé de `EMBOURBEE.enfonce` 0,9 (la boue du décor doit cacher les pattes). Elle se débat pendant `avant` images (défaut 45) : à-coups, tête tendue vers le haut, oreilles qui battent, naseaux, gerbes de boue ; puis elle tourne la tête vers son flanc `cote` (le mettre côté caméra) : demi-paupières, sourcils bas, oreilles tombantes, blasée. `bat={false}` pour l'atteler à la charrette.
- `geste="tireCharge"` : marche ralentie (cycle `TIRE_CHARGE.cycle` 50), penchée, tête basse, oreilles couchées, naseaux qui soufflent, mottes de boue ; AVANCE de `TIRE_CHARGE.vitesse`. Corde : de `reperesMule({ …, geste }).palonnier` (derrière la croupe) jusqu'à l'attelage de la maison.

## Limites connues
- Vérifié sur images fixes seulement (2 passes + une reprise du geste `gratteTete`), pas en mouvement continu.
- Convention supposée du Verin (pas encore écrit au moment de ce travail) : barre le long de X à `tour` 0, `tour` autour de +Y. Si le Verin diffère, décaler `tour0` ou passer `bout = -1`. La barre pousse vers l'avant de l'ouvrier ; elle tient à hauteur de taille (0,75 à 0,9) : plus haut, il se redresse mal.
- Bras courts (0,52) : la main de `gratteTete` se pose sur le haut du côté de la tête, pas au sommet ; `porteRondin` : une seule main sur le rondin.
- `glisseVerin` se lit de profil (de face, la poutre cache le visage) ; le pied replié traverse un peu le sol.
- La vapeur du thé et le souffle sont de petits cubes opaques (style pixel) ; tasse, journal, verre, assiette, cuillère, balai, sifflet, canne, mouchoir sont dessinés par les gestes ; la pancarte, le vérin, la table, la chaise et l'escalier sont aux décors.
- `descendMarche` : il quitte son `at` (repère du perso) de `cible` ; pour enchaîner, déplacer `at` de `cible`. La jupe de la mère saute de la forme « debout » à « assise » d'un coup (pas de transition).
- `tireCharge` : le bât reste visible si `bat` n'est pas mis à false ; pas de collier dessiné.
