# Humain (`src/blocs/persos/Humain.tsx` + `persos/humain/`) : la brique commune et ses ajouts par vidéo

Page d'entrée pour tout ce qui concerne `<Humain>`. Chaque tenue a sa notice (liens ci-dessous) ; cette page sert à retrouver ce qui est **réutilisable d'une tenue à l'autre**. Règle n° 2 bis du catalogue : un ajout fait par une vidéo se déclare ici ET dans la notice de la vidéo.

## Principe
`<Humain f action tenue at yaw taille … />`, `f` = image LOCALE de l'action. Les actions sont enregistrées par fichier (`enregistreActions` dans `humain/ouvrier.ts`) : n'importe quelle action peut être jouée par n'importe quelle tenue (le geste travaille sur le squelette, pas sur l'habit), à condition de fournir l'objet tenu (pancarte, plan, rondin…) : les gestes ne dessinent pas leurs accessoires, sauf mention contraire dans leur notice. Enchaînement : `sequence` (fondu de 8 images). Repères : `repereHumain`, `priseHumain(nom, q)`, `mainsHumain(q)` (vidéo 5), repère `bouche` (vidéo 7).

## Ajouts de la vidéo 3 (garde)
Options `allure` (vitesse d'avance de `court` et `approche`) et `tasY` (`enseveli`) ; props `chapeau`, `chapeauEnvol`, `chapeauDerive`, `chapeauSol` (chapeau qui s'envole, valable pour toute tenue coiffée d'un chapeau de garde ou d'habitant). Expressions `inquiet`, `panique`, `penaud`, `idee` ; bouche `ondule`. Notice : `notices/garde.md`.

## Ajouts de la vidéo 5 (pont de Londres)
12 gestes `ActionPont` (liste ci-dessous), expressions `ravi`, `carnassier`, `essouffle`, `perplexe`, `flegme`, `joie` et bouches `dents`, `halete`, `rire` (pour toutes les tenues), prop `parapluie`, `priseHumain`, `mainsHumain`, `pointsBras`, `rotVers`, `placeFaceAFace` (deux personnages face à face). Notice : `notices/humains-pont.md`.

## Ajouts de la vidéo 6 (voyageur)
Options `humeur` (`chute`), `frein` (`remonte`), `assis` (`regardeMontre`) ; props `visiere`, `sac` ; `placeAuBord`. Gestes en l'air au pivot central (`CENTRE_VOYAGEUR`). Notice : `notices/voyageur.md`.

## Ajouts de la vidéo 7 (McCurdy)
Props `etat` (vivant, embaumé, fluo), `sansBrasDroit`, `cercueil` (`GABARIT_CERCUEIL`), `variante`, `lueur` ; repère `bouche` pour toutes les actions ; actions `ActionMcCurdy` (20). Notice : `notices/persos-mccurdy.md`.

## Ajouts de la vidéo 8 (Chicago)
Actions `ActionChicago` (13), tenues `TENUES_CHICAGO`, `TETE_ENFANT` (enfant : `taille` 0,6), `Rondin`, assis sur chaise (`CHAISE`, `TABLE`). Notice : `notices/persos-chicago.md`.

## Ajouts de la vidéo 9 (plongeurs)
Tenues `'plongeur'` (`variante` '0' / '1', sinon tirée de la graine) et `'photographe'` (`TenuePlongee`, `TENUES_PLONGEE`, `equipementPlongee(cle)`), équipées de masque, détendeur, bouteille et palmes (`equipe={false}` pour les retirer). Actions `ActionPlongeur` (8) : `nage` (AVANCE `NAGE_VITESSE`), `descend`, `eclaire`, `gratteMasque`, `photographie` (pivot = centre du corps, `CENTRE_PLONGEUR` 0,95), `rateau`, `decourage` (pivot = pieds), `embusque` (à plat ventre, pivot = sable sous le nombril). Options `lampe` (lampe dans la main `cote`, défaut −1) et `balaye` (degrés). Clés `GRATTE_MASQUE_CLES`, `PHOTO_CLES`, `RATEAU_CLES`, `DECOURAGE_CLES`, `eclatFlash(f, F)`. Repères en plus de `mainG`/`mainD` : `detendeur`, `lampe`, `appareil`, `rateau`. Pose : `(p as PosePlongee).plo` (palmes, lampe, appareil, râteau, bulles), dessiné par le Humain. Jambe : prop `palme` (nœud dessiné à la cheville). Objets seuls : `Lampe`, `AppareilPhoto`, `Rateau`, `Bulles`. Notice : `notices/plongeurs.md`.

## Ajouts de la vidéo 10 (barrage Hoover, 1931)
Tenues `'ouvrier1931'` (`variante` '0'…'2', sinon tirée de la graine), `'acrobate'` (même homme, même `variante`, + ceinture et tours de cuisse du baudrier), `'ingenieur1931'` (`TenueHoover`, `TENUES_HOOVER`, `cleHoover`). Actions `ActionHoover` (11) : debout `epongeFront`, `sauteBottes`, `pietine`, `joueGlace`, `grelotte`, `pouceLeve`, `montrePlan` ; `dansBeton` (pivot = SURFACE du béton) ; suspendus `suspenduCorde`, `marteauPiqueur`, `allumeMeche` (pivot = ANNEAU de la corde, au-dessus de la tête). Nouvelle option **`enfoncement`** (mètres sous la surface du béton : `dansBeton` défaut 0,85, `pietine` défaut 0,08). Repères en plus de `mainG`/`mainD`/`bouche` : `anneau` (suspendus : où accrocher la `Corde`), `dynamite`, `meche`, `pointe` (marteau), `joue` (`joueGlace`), `pouce`, `plan`, `surface`. Pose : `(p as PoseHoover).hoo.objets` (selle, marteau, dynamite, allumette, plan, tuyau), dessinés par le Humain. Coiffes seules : `CasqueBouilli`, `ChapeauIngenieur`. Notice : `notices/persos-hoover.md`.

## Ajouts de la vidéo 11 (chaloupe du William Brown, 1841 ; tribunal, 1842)
Tenues `TenueChaloupe` (`TENUES_CHALOUPE`, `VARIANTES_CHALOUPE`, `cleChaloupe`) : `'emigrant'` ('0'…'2'), `'emigrante'` ('0', '1'), `'marin1841'` ('0', '1'), `'holmes'`, `'second'`, `'capitaine'`, `'frank'`, `'soeur'` ('0' châle bleu, '1' châle vert), `'juge1842'`, `'jure1842'` ('0'…'2') ; jupe longue en relief (émigrante, sœur, juge) qui suit la posture assise. Actions `ActionChaloupe` (18, liste ci-dessous). **Nouvelles options** : `posture` ('assis' : pivot = DESSUS DU BANC, pieds `BANC.y` = 0,45 plus bas ; 'accroupi' : assis au fond, pivot = plancher ; 'debout' : pivot = plancher) et `roulis` (amplitude en degrés du balancement qui compense le roulis, défaut 4). **Expressions** (toutes tenues) : `peur`, `froid`, `supplie`, `honte`, `resigne`, `determine` ; **bouches** `tremble`, `triste`. Repères en plus de `mainG`/`mainD`/`bouche` : `eau`, `manche`, `lanterne`, `main`, `epauleG`, `epauleD`, `mains`, `mainJointe`, `coup`, `doigt`. Placements : `placeMainEpaule`, `placeDeux`, `placeEnfant`. Objets dessinés : coiffe tenue à la main, marteau du juge (`(p as PoseChaloupe).chal.objets`). Notice : `notices/persos-chaloupe.md`.

## Ajouts de la vidéo 12 (termites de la caatinga : le chercheur de terrain)
Tenue **`'chercheurTerrain'`** (`TenueTermites`, `TENUES_TERMITES`, `TONS_TERRAIN` ; habits `humain/termitesTextures.ts`, reliefs `humain/termitesTenue.tsx`) : chapeau de brousse (suit `p.chapeau`, `chapeau={false}` pour l'ôter), chemise kaki manches retroussées, gilet sable à 4 poches en relief, carnet vert dans la poche de poitrine gauche, stylo, mètre ruban jaune à la ceinture (côté droit), pantalon de toile, chaussures de marche ; carnation hâlée, cheveux bruns. Gestes `ActionTermites` (`humain/termites.ts`, debout, pivot = sol, aucun n'avance) :
- `mesure` : décroche le mètre (main `cote`, défaut −1 = sa droite), le ruban monte à la verticale jusqu'à `cible[1]` m (défaut `MESURE.hauteur` 2,5) en ondulant, il le suit des yeux sur la pointe des pieds, l'autre main pousse le ruban ; le ruban rentre d'un coup (sursaut, chapeau qui saute) ; il se penche et le ruban file à l'horizontale vers son côté `cote` sur `cible[0]` m (défaut `MESURE.longueur` 9), petite poussière au bout. Clés `MESURE_CLES` = { sort 6, monte 10, haut 38, tient 54, rentre 60, baisse 72, etale 78, large 112, fin 124 } (`cles` pour les déplacer). Repères `metre` (= `main`, le boîtier), `bout` (crochet du ruban), repère de l'action. Le ruban est rigide (dessin « jouet ») ; l'horizontale reste à ≈ 0,45 m du sol et descend doucement (≈ 0,2 m au bout de 9 m).
- `noteCarnet` : sort le carnet de sa poche (0 → `sort`), le tient ouvert main gauche, écrit main droite, lève les yeux vers `tourne` (degrés) puis reprend, tapote le crayon contre son menton (perplexe), boucle de `NOTE_PERIODE` = 96 images. Clés `NOTE_CLES` = { sort 10, leve 34, reprend 48, menton 74, fin 88 }. Repères `carnet`, `crayon`.
- `ebahi` : yeux qui s'écarquillent, recule d'un pas (`EBAHI_PAS` 0,32 m vers −Z, le pivot reste : placer le personnage en conséquence), lève la tête, le chapeau bascule et il le retient de la main `cote` (défaut +1), l'autre bras s'écarte, bouche bée qui reste (balancement, clignements). Clés `EBAHI_CLES` = { recul 4, pose 14, chapeau 9 }. Repère `chapeau`. `tourne` : vers où il regarde.
Objets dessinés par le Humain (`(p as PoseTermites).ter.objets` : `metre`, `carnet`, `crayon`) ; la tenue cache alors le mètre de sa ceinture et le carnet de sa poche (`metreMain`, `carnetMain`). Objets seuls : `ChapeauBrousse`, `BoitierMetre`, `RubanMetre` (`longueur`, `onde`, `f`), `METRE`. Exemple : `<Humain f={l} tenue="chercheurTerrain" action="mesure" at={[x, 0, z]} yaw={25} cles={{ haut: motDe('L03', 'haut') - debut }} />`. Banc : `TermitesTestPersos --props='{"essai":"mesure","l":46}'` (ou `noteCarnet`, `ebahi`).

## Ajouts de la vidéo 13 (Gibraltar : le géologue sur le bateau-foreuse)
Geste **`souleveCarotte`** (`ActionGibraltar`, `humain/gibraltar.ts`, debout, pivot = sol, n'avance pas, toute tenue ; prévu avec `chercheurTerrain`) : il se penche et saisit à deux mains une carotte posée en travers devant lui (`CAROTTE.posee` = [0, 0,82, 0,5] dans son repère : table à 0,82 m), anticipation (se tasse, dents serrées), la soulève à la poitrine en s'étirant, la présente devant lui inclinée de 18° (vers `tourne`), regarde la carotte bouche bée puis la caméra, fier et grand sourire, petits hochements et rebond amorti. Clés `CAROTTE_CLES` = { prend 10, tasse 16, leve 28, montre 44 } (`cles` pour les déplacer). La carotte n'est PAS dessinée par le Humain : repères `carotte` (centre) et `carotteBout` (bout côté main gauche), `mainG`, `mainD` ; `CAROTTE` = { longueur 1,1, rayon 0,07, posee }. Dessin prêt à l'emploi : `Carotte` (`gibraltar/decors/GrosPlans`), ou `CoupeFondMarin geologue={l}` qui pose tout seul le géologue et sa carotte. Exemple : `<Humain f={l} tenue="chercheurTerrain" action="souleveCarotte" at={GEOLOGUE.at} yaw={0} tourne={-15} />`. Notice : `notices/grosplans-gibraltar.md`.

## Gestes réutilisables par toutes les tenues
| geste (`action`) | ce qu'il fait | vidéo | notice |
|---|---|---|---|
| `plantePancarte` | planter un piquet ou une pancarte d'un coup sec (option `cible` pour la hauteur du sol) | 5 | `humains-pont.md` ; réutilisé en vidéo 8 avec `PLANTE_BOUE_CIBLE` |
| `frotteMains` | se frotter les mains (ravi) | 5 | `humains-pont.md` ; reprise vidéo 7 |
| `serreMain` | serrer la main (deux personnages, `placeFaceAFace`) | 5 | `humains-pont.md` |
| `tapeMain` | se taper dans la main à deux (`placeTape`) | 7 | `persos-mccurdy.md` |
| `tireCordeVain` | tirer une corde en vain puis souffler | 5 | `humains-pont.md` |
| `peintNumero` | peindre un trait au pinceau | 5 | `humains-pont.md` |
| `lisPlan` | lire un plan et le retourner | 5 | `humains-pont.md` |
| `chercheBloc` | chercher du regard en visière, repérer, pointer | 5 | `humains-pont.md` |
| `porteBloc`, `caleBloc` | porter un bloc contre soi en avançant, le caler | 5 | `humains-pont.md` |
| `porteRondin` | porter un rondin sur l'épaule, à deux (`placeRondin`) | 8 | `persos-chicago.md` |
| `porteCercueil` | porter à deux un objet par une poignée | 7 | `persos-mccurdy.md` |
| `regardeParapet`, `gratteTete` | se pencher par-dessus un parapet ; se gratter la tête sous le chapeau | 5, 8 | `humains-pont.md`, `persos-chicago.md` |
| `sauteJoie` | sauter de joie | 5 | `humains-pont.md` |
| `accrocheEcriteau` | accrocher un écriteau à un clou | 5 | `humains-pont.md` |
| `nage`, `descend`, `eclaire`, `gratteMasque`, `photographie`, `embusque`, `rateau`, `decourage` | nager à plat en palmant (le corps reste à plat même sans tenue de plongée ; masque, bouteille et palmes avec la tenue `plongeur`) ; descendre ; éclairer avec une lampe ; se gratter la tête en suspension ; photographier ; s'embusquer à plat ventre ; râteau l'air innocent ; découragé | 9 | `plongeurs.md` |
| `soupire`, `attendMontre`, `regardeMontre` | soupirer ; sortir et lire une montre (gousset ou poignet) | 7, 6 | `persos-mccurdy.md`, `voyageur.md` |
| `mange`, `leveVerre`, `assisThe`, `coucou` | assis à une table ; coucou debout avec `assis={false}` | 8 | `persos-chicago.md` |
| `siffle`, `balaie`, `marcheMouchoir`, `descendMarche`, `sortPerron` | sifflet, balai, mouchoir sur le nez, marche trop haute, perron | 8 | `persos-chicago.md` |
| `epongeFront`, `sauteBottes`, `pietine`, `joueGlace`, `grelotte`, `pouceLeve`, `montrePlan`, `dansBeton` | s'éponger le front (casque soulevé) ; sol brûlant ; tasser le béton ; joue contre un pain de glace ; grelotter ; pouce levé et clin d'œil ; dérouler et montrer un plan ; debout dans le béton, hausser les épaules, enjamber le coffrage | 10 | `persos-hoover.md` |
| `suspenduCorde`, `marteauPiqueur`, `allumeMeche` | suspendu sur une selle de corde contre une paroi (selle dessinée, repère `anneau`) | 10 | `persos-hoover.md` |
| `assisRoulis`, `grelotteAssis`, `ecopeMains`, `ecopeChapeau`, `rame`, `supplie`, `detourne`, `serreEnfant` + `blotti`, `teteBasse`, `marteauJuge` | assis sur un banc qui roule (vie : regards, clignements, frissons, buée) ; grelotter ; écoper aux mains ou au chapeau ; ramer ; supplier mains jointes ; détourner les yeux ou se cacher le visage ; serrer un enfant ; tête basse le bonnet entre les mains ; frapper du marteau (option `posture`, `roulis`) | 11 | `persos-chaloupe.md` |
| `leveLanterne`, `seLeve`, `leveDeux`, `agiteChapeau`, `designe`, `mainEpaule` + `basculeBord` | lanterne levée (repère `lanterne`, `balaye`) ; se lever instable ; se lever à deux main dans la main ; agiter son chapeau ; désigner du doigt ; main sur l'épaule et bascule par-dessus le plat-bord, sans violence, la silhouette sort du cadre | 11 | `persos-chaloupe.md` |
| `mesure`, `noteCarnet`, `ebahi` | mesurer au mètre ruban (vertical puis horizontal) ; noter dans un carnet ; reculer ébahi en retenant son chapeau (mètre, carnet et crayon dessinés) | 12 | `humain.md` (ci-dessus) |
| `souleveCarotte` | se pencher, soulever à deux mains une carotte (ou tout objet long) posée en travers, la présenter fièrement (repères `carotte`, `carotteBout`) | 13 | `humain.md` (ci-dessus) |
| `idee`, `court`, `approche`, `mainsVides`, `ouvrePorte` | doigt levé ; course comique ; accroupi mains tendues ; penaud ; porte | 3 | `garde.md` |
| `faitLaQueue`, `glissePiece`, `assisCinema`, `sursaute` | faire la queue ; glisser une pièce ; assis au cinéma ; sursauter | 7 | `persos-mccurdy.md` |

Les gestes d'une tenue très précise (vérin, barre, cercueil d'Elmer, plongeon du voyageur…) restent sur la ligne de leur tenue au catalogue.
