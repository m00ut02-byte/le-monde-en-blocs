# Notice « persos chaloupe » : passagers, marins, Holmes de 1841, tribunal de 1842 (vidéo 11) + `FouleChaloupe`

Extension de l'humain (vidéos 1 à 10 inchangées). Fichiers : `persos/humain/chaloupe.ts` (18 gestes, placements), `chaloupeTextures.ts` (habits, visages, marques des expressions), `chaloupeTenue.tsx` (coiffes, châle, jupe, épaulettes, objets) ; branchements dans `Humain.tsx`, `humain/textures.ts` (expressions, bouches), `humain/ouvrier.ts` (`ActionChaloupe`, options `posture`, `roulis`). Foule : `src/blocs/chaloupe/objets/Foule.tsx` (aussi dans `objets/index.ts`).
**Importer depuis `src/blocs/persos/Humain.tsx`**. Banc d'essai : `ChaloupeTestPersos` (`chaloupe/tests/TestPersos.tsx`, 300 images ; un essai seul : props `{"essai":"…"}` parmi tenues…tenues6, visages, visages2, holmes, ecope, rame, lanterne, leve, epaule, supplie, soeurs, detourne, enfant, agite, tribunal, foule, fouleAube). Planche : `out/blocs/chaloupe/persos/planche.png` ; stills : `node out/blocs/chaloupe/persos/stills.mjs <dossier> essai:image …`.

## Tenues (`tenue=…`, `variante`) : 1,9 de haut, regarde +Z, +X = sa main GAUCHE
`emigrant` '0' casquette grise, veste brune rapiécée, gilet, moustache / '1' chapeau mou, veste olive, barbe rousse / '2' casquette bleue, veste bleu-gris, foulard rouge, brun ; `emigrante` '0' coiffe blanche, châle brique, robe brune à tablier / '1' fichu prune, châle ocre, robe gris-bleu ; `marin1841` '0' bonnet gris, caban marine / '1' bonnet bleu, vareuse brune, moustache ; `holmes` (prendre `taille` 1,06) bonnet rouge sombre, caban bleu nuit, mâchoire carrée, barbe de trois jours dense ; `second` manteau long à boutons de laiton, casquette à visière, moustache, favoris ; `capitaine` redingote croisée à galons, épaulettes, casquette à visière dorée, barbe grise ; `frank` jeune blond imberbe, casquette brune, veste claire ; `soeur` '0' châle bleu + coiffe, '1' châle vert + fichu ; `juge1842` toge noire, rabat blanc, favoris gris, tête nue ; `jure1842` '0'…'2' redingote (noire, brune, verte), gilet, cravate haute, favoris. Enfant : tenue `enfant` de la vidéo 8 (`taille` 0,6). `chapeau={false}` : tête nue. Coiffe seule : `<CoiffeSeule c={coiffeChaloupe(cle)!} />`.

## Expressions (toutes tenues) : `expr=…`
`peur` (yeux énormes, sueur froide, bouche `tremble`), `froid` (nez et pommettes rougis, lèvres bleues, dents serrées), `supplie` (yeux mouillés, larmes, bouche ouverte), `honte` (rougeur, yeux mi-clos, petite bouche), `resigne` (paupières lourdes, cernes, bouche `triste`), `determine` (paupières lourdes, sourcils bas, mâchoire serrée, bouche aux coins tombants). En S13 : `expr="determine" regard={[0, 0]}` (ou `[0, 0.2]` en contre-plongée).

## Postures et pivots (option `posture`)
- `'assis'` : **pivot = dessus du banc** sous le bassin (`Place.y` de la chaloupe pour une place assise), pieds au plancher `BANC.y` (0,45) plus bas et `BANC.pieds` (0,17) devant. Haut de la tête ≈ 1,85 au-dessus du plancher.
- `'accroupi'` : assis au fond, genoux remontés, bras autour des genoux ; pivot = plancher.
- `'debout'` : pivot = plancher sous les pieds, jambes écartées, bras un peu écartés (équilibre).
- `roulis` : amplitude (degrés, défaut 4) du balancement commun `roulisChaloupe(f)` (période `ROULIS.periode` 126) que le corps compense ; tête en retard de 9 images. Décaler les voisins par `retard`.

## Gestes (`action=…`, images LOCALES ; `cles` pour recaler)
| action | posture (pivot) | ce qu'il fait | clés, constantes, repères |
|---|---|---|---|
| `assisRoulis` | selon `posture` (défaut assis) | compense le roulis, regards, clignements, frissons, buée ; expression de fond selon `humeur` 0…1 (froid → résigné → peur) ; 3 styles de bras tirés de la graine | — |
| `grelotteAssis` | assis | bras serrés qui frottent, tremblement, dents qui claquent, buée rapprochée | — |
| `ecopeMains` / `ecopeChapeau` | assis | se penche, puise au fond, lève et jette l'eau par-dessus le plat-bord côté `cote` (défaut +1) ; gerbe d'eau ; le chapeau (sa coiffe, dessinée) sert de bol et se renverse | `ECOPE_PERIODE` 32 (`periode`), `ecopeLance(k)` = image du k-ième jet ; repère `eau` |
| `rame` | assis | tire l'aviron à deux mains (poignée côté `cote`) en se renversant, revient penché | `RAME_PERIODE` 48, `phaseRame(f)` (0 attaque … 0,45 dégagé) ; repère `manche` |
| `leveLanterne` | défaut debout | lanterne au bout du bras `cote` (+1) levé (main à 1,62 debout, 1,12 assis), l'autre bras écarté ; `balaye` (degrés) : la promène sur les visages | `LANTERNE_BALAYE_PERIODE` 150 ; repère `lanterne` = où accrocher `<Lanterne position=… />` |
| `seLeve` | assis → debout | pousse sur ses cuisses, se lève (pieds plantés à `LEVE_PIEDS` [0, −0,45, 0,2]), vacille bras écartés | `SE_LEVE_CLES {monte 8, debout 24}` |
| `mainEpaule` | debout | tend le bras `cote` (−1), pose la main sur `cible`, pousse d'un geste ferme (sans coup), lâche, baisse les yeux ; mâchoire serrée | `MAIN_EPAULE_CLES {tend 4, pose 12, pousse 22, lache 32}` ; repère `main` ; placer avec `placeMainEpaule` |
| `basculeBord` | assis, dos au plat-bord | lève les yeux (peur puis résignation), mains à demi levées paumes ouvertes ; à `pousse` bascule en arrière autour de l'arête (`cible` = [0, BASCULE.bordY 0,55, BASCULE.bordZ −0,3]), yeux fermés, sans cri, sort par le bas ; à `sorti` il n'est plus là (rendu à y −60 : ne plus le dessiner) | `BASCULE_CLES {pousse 20, sorti 44}` ; repères `epauleG`, `epauleD` |
| `supplie` | assis (ou autre) | penché, mains jointes devant la poitrine qui tremblent, yeux levés (`tourne` vers celui qui est debout), larmes, il parle | repère `mains` |
| `leveDeux` | défaut assis → debout | se lève, prend la main de sa voisine côté `cote` (+1 = à sa gauche), la regarde, puis regarde droit, digne | `LEVE_DEUX_CLES {monte 6, debout 22, main 26, regarde 34}`, écart `cible[0]` (défaut `LEVE_DEUX_ECART` 0,62) ; repère `mainJointe` ; `placeDeux(centre, yaw)` |
| `detourne` | assis | `humeur` < 0,5 : détourne tête et yeux du côté opposé à `cote` ; ≥ 0,5 : se cache le visage dans les mains, épaules qui tremblent | `cles.tourne` (défaut 0) |
| `serreEnfant` + `blotti` | assis / accroupi (enfant, pivot plancher) | penchée, les bras autour de l'enfant assis au plancher devant elle, le berce ; l'enfant adossé, lève les yeux vers elle | `placeEnfant(mere)` → place de l'enfant (`ENFANT {z 0,44, taille 0,6}`) |
| `agiteChapeau` | défaut assis → debout | se lève, retire sa coiffe, l'agite au-dessus de la tête (dessinée), l'autre main en porte-voix, crie de joie | `AGITE_CLES {monte 4, debout 20, retire 24, agite 30}` |
| `marteauJuge` | assis (siège) | lève le marteau (main `cote`, −1, dessiné) et frappe `cible` (défaut `MARTEAU_J_CIBLE` [−0,22, 0,32, 0,5] : pupitre 0,32 au-dessus du siège), rebond, poussière | `MARTEAU_J_CLES {leve 6, frappe 16, fin 34}` ; repère `coup` ; marteau seul : `MarteauJugeMain` (`MARTEAU_JUGE`) |
| `designe` | défaut debout | bras `cote` (+1) tendu vers `cible` (repère de l'action, défaut `DESIGNE_CIBLE`), index pointé, petits coups, parle | `cles.leve` (4) ; repère `doigt` |
| `teteBasse` | assis | voûté, tête basse, tourne son bonnet (dessiné) entre ses mains ; `cles.leve` : relève la tête vers `tourne` (expression `determine`) | — |
Tous les gestes donnent `mainG`, `mainD`, `bouche`. Gestes debout dans une chaloupe : le pivot est le plancher (le second est debout SUR l'assise de poupe : pivot = `Place.y`).

## `FouleChaloupe` (`src/blocs/chaloupe/objets/Foule.tsx`) — à poser DANS `<Chaloupe>` (repère de la chaloupe)
```tsx
<Chaloupe f={f} force={0.5} charge={1}>
  <FouleChaloupe places={PLACES_CHALOUPE} f={f} vides={videesA(f)} humeur={0.5}
    action={{ 0: { action: 'lanterne', balaye: 20 }, 8: 'ecope', 12: 'ecopeChapeau', [v]: { action: 'basculer', de: t0 }, 1: { action: 'mainEpaule', vers: v, de: t0 } }} />
</Chaloupe>
```
Props : `places: Place[]` (radians, `y` = appui) ; `f` ; `vides?: number[]` (non dessinées) ; `action?: Partial<Record<number, ConsignePlace>>` où `ConsignePlace` = nom ou `{ action, de?, cles?, cote?, cible?, expr?, regard?, tourne?, humeur?, balaye?, parle?, vers? }` ; `humeur?` (0…1, défaut 0,4) ; `roulis?` (défaut 4 ; aube calme : 1,5) ; `masque?: number[]` (places dessinées à part par le chapitre) ; `enfants?: number[] | false` (mères qui serrent un enfant, défaut `meresFoule()` : 3 émigrantes assises dont l'enfant ne gêne personne) ; `hommes?` (places forcées en hommes, défaut `PLACES_VIDEES`) ; `effets?` (false : sans buée ni frissons).
Actions de foule : `assis`, `grelotte`, `ecope`, `ecopeChapeau`, `serreEnfant`, `detourne`, `cache` (visage dans les mains), `supplie`, `basculer` (se tourne dos au plat-bord le plus proche entre `pousse` − 34 et `pousse` − 18, arête calculée sur la vraie coque, disparaît à `sorti`), `leve`, `leveDeux` (`vers` = la partenaire : côté et écart calculés), `agiteChapeau`, `lanterne`, `rame`, `teteBasse`, `mainEpaule` (`vers` = la place poussée : il se met debout à côté d'elle, `placeMainEpaule`), `designe`.
Tenues fixes : 0 second, 1 Holmes, 2 Frank, 3-4 sœurs, 5-6 marins, `PLACES_VIDEES` en émigrants, le reste une femme sur deux (+ 2 marins) : `habitsFoule()`. Sans consigne, chacun est décalé d'un temps (`retard` de 0 à 18 images, vague de la poupe à la proue) ; avec consigne, `de` fixe l'instant exact (pas de retard).

## Limites connues
- Vérifié sur images fixes (2 passes + planche), pas en mouvement continu ; la vue de la foule n'a été regardée qu'en plongée haute (les coiffes dominent vues d'en haut : pour lire les visages, caméra plus basse, ≤ 30° d'élévation, face aux passagers qui regardent la poupe).
- Banc de 0,45 m pour des jambes de 0,62 : assis, les jambes descendent en pente raide (assis « haut ») ; cachées en plongée.
- `mainEpaule` : il se place à côté de la victime, pas en face (deux grosses têtes de face se touchent) ; il ne marche pas jusqu'à elle (couper ou le masquer de la foule). Le chapitre gère le compteur, le plouf (`Plouf` à l'arête du plat-bord à `sorti` − 10 environ) et cadre les visages.
- `basculeBord` : pivote sur l'arête sans glisser ; les jambes traversent un peu le plat-bord pendant la bascule (12 images).
- Les accroupis et les enfants peuvent frôler les tibias des voisins dans les places les plus serrées.
- `leveLanterne`, `agiteChapeau` : bras courts, la main monte à 1,62 m seulement (pas au-dessus de la tête de 1,9).
- La lanterne n'est pas dessinée par le geste : `<Lanterne position={repereHumain('lanterne', q)} />`. Les avirons du canot ne le sont pas non plus (`phaseRame` pour les synchroniser).
