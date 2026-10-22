# Vidéo 17 (gratte-ciel) — brief commun des 4 chapitres

À lire après `CONTRAT.md` et `STORYBOARD.md`. Les règles de vitesse de `src/blocs/PROCESS.md` s'appliquent : une passe, pas de retouche évitable. **Budget très serré : va droit au but, deux itérations d'images au plus, rapport court.** Format problème → solution (modèle : `src/blocs/maison/chapitres/`) : chaque pièce se pose PILE sur son mot avec un « clac », coupes franches, débit vif.

## Briques (faites : ne les modifie pas ; lis leurs notices et regarde leurs planches)
- **Déformation partagée** : `src/blocs/gratteciel/decors/deformation.ts` (`EtatDeformation`, `SuitTour`, `deformePoint`, `dxFlexion`). UN SEUL `EtatDeformation` par plan, passé à TOUTES les briques du plan (tour, sommet, réseaux, effets) : c'est ce qui garantit les raccords.
- **Tour** : `TourGratteCiel`, `REPERES_TOUR`, `COTES_TOUR` (`decors/index`, notice `tour-gratteciel.md`, planche `out/blocs/gratteciel/tour/planche.png`). `beton` ≥ 0,5 = tour en béton plein (S01-S04) et `acier` anime l'ossature ; `ecrase` déplace la tour SANS passer par `deformation.ts` : rien d'autre accroché pendant S04. Les gradins du sommet (`forme`) se voient de trois quarts ou en coupe, peu de face. Le soir, régler l'exposition du look.
- **Sol et ville** : `SolVille`, `REPERES_SOL` (notice `sol-ville-gratteciel.md`, planche `out/blocs/gratteciel/sol/planche.png`).
- **Sommet** : `BureauSommet`, `Pendule`, `REPERES_SOMMET`, `decalagePendule`, `roulisBureau` (notice `sommet-gratteciel.md`, planche `out/blocs/gratteciel/sommet/planche.png`). Les employés sont petits en plan large : serrer sur eux. Le contre-temps du pendule ne se lit franchement qu'avec une caméra FIXE et `balance` ≥ 0,6.
- **Réseaux** : `ReseauEau`, `Ascenseurs`, `REPERES_RESEAUX`, `camSuitTour` (notice `reseaux-gratteciel.md`, planche `out/blocs/gratteciel/reseaux/planche.png`). **Les plans larges des gaines sont illisibles** (la colonne fait 10 px) : raconte S10-S11 en plans moyens et gros plans (`robinet`, `pompe`, `palier`) ; pour « l'eau monte par paliers », enchaîne 2-3 coupes rapides sur des étages techniques successifs (ou un travelling vertical rapide le long de la gaine) plutôt qu'un plan de toute la tour. Le gag du câble (`cable`) est petit : cadre serré sur la fibre qui lâche, treuil dans le champ si possible.
- **Effets** : `Vent` (monter `epaisseur` en plan large), `Tourbillons` (`vue` `'dessus'` ou `'deux'` : les spirales `'cote'` s'aplatissent de trois quarts), `Eclair` (`depart` réglable), `Poussiere`, `Fissures`, `EtoilesMalDeMer` (petites : `taille` ≥ 2 près d'une tête) (`objets/index`, notice `effets-gratteciel.md`).
- **Mondo guide** : `src/blocs/marque/guide/`, notice `mondo.md`. 4 moments : S01 (surgit sur le toit), S08 (teint vert, `EtoilesMalDeMer` au-dessus de lui), S09 (émerveillé devant la boule), S12 (au sommet, content, reste jusqu'à la fin).
- **Habillage** (fait, ne pas modifier) : `src/blocs/gratteciel/Habillage.tsx`, section « Vidéo 17 » de `notices/habillage.md`. Étiquettes dans le tiers haut (vers y 360) : PIEUX (S03), OSSATURE (S04), NOYAU (S05), 660 T et AMORTISSEUR (S09), SKY LOBBY (S11). Positions pilotables : tu peux exporter `POSITION_PIEUX_C1`, `POSITION_OSSATURE_C2`, `POSITION_NOYAU_C2`, `POSITION_660T_C3`, `POSITION_AMORTISSEUR_C3`, `POSITION_SKYLOBBY_C4` (fonctions `(f) => { x, y, pointe? }` : `pointe` = point écran visé, l'étiquette y tire un pointillé), l'assemblage les branchera. Vérifie avec `GratteCielCnHabille`.
- **Sons** : `src/blocs/gratteciel/sons.json` (`repere_s`, gain conseillé). Image du repère = événement − round(repere_s × 30). La musique est déjà calée : tes `CUES_Cn` = bruitages et ambiances.

## Règles qui évitent les retouches (leçons des vidéos 14, 15 et 16)
- **Anti-clignotement** : jamais deux faces coplanaires ; rien dans le plan z = 0 hors la tour et le sol.
- **Pas de blanc brûlé** : béton, vitres, nuages, éclair, ciel : vérifie chaque plan sur son image la plus lumineuse.
- **Le sujet remplit le cadre** : la tour fait 10 fois sa largeur : en plan large elle n'occupe qu'une colonne étroite. Alterne plans larges (pour la silhouette, le vent, la flexion) et plans serrés en coupe (sol, étages du bas, sommet, gaines) où le sujet fait au moins 50 % de la largeur ; de la matière en haut ET en bas, aucun grand vide de ciel uni.
- Bande des sous-titres y ≈ 1180-1420 : aucun visage ni action clé pendant la voix ; Mondo jamais dedans, au moins 150 px.
- **Avant ton rapport, regarde ton chapitre EN MOUVEMENT** (rendu vidéo basse définition) : raccords entre les plans (même état de la tour d'un plan à l'autre : étages, acier, noyau, forme, vitres), objets qui traversent, petites bêtes ou particules qui frôlent la caméra, clignotements.
- **Personne d'autre que l'assemblage ne vide les dossiers Temp de Remotion** ; ton `stills.mjs` empaquette dans `out/blocs/gratteciel/cN/_bundle` puis le supprime.

## État cumulatif de la tour (chaque plan part de l'état final du plan précédent)
| Plan | beton | acier | noyau | forme | vitres | paratonnerre | sol | déformation |
|---|---|---|---|---|---|---|---|---|
| S01 | 1 | 0 | 0 | 0 | 0 | 0 | sans pieux | `etages` 0 → 1 |
| S02 | 1 | 0 | 0 | 0 | 0 | 0 | sans pieux | `enfonce` 0 → 1, `penche` 0 → 4° |
| S03 | 1 | 0 | 0 | 0 | 0 | 0 | `pieux` 0 → 1, `radier` | revient à 0 (la tour se redresse sur ses pieux) |
| S04 | 1 → (acier) | 0 → 1 | 0 | 0 | 0 | 0 | pieux | `ecrase` monte puis disparaît quand l'acier remplace le béton |
| S05 | ossature | 1 | 0 → 1 | 0 | 0 | 0 | pieux | `plie` 0 → 1 puis revient à 0,15 quand le noyau monte |
| S06 | ossature | 1 | 1 | 0 | 0 | 0 | — | `tremble` 0 → 1 |
| S07 | ossature | 1 | 1 | 0 → 1 | 0 | 0 | — | `tremble` 1 → 0,2 |
| S08 | ossature | 1 | 1 | 1 | 0 | 0 | — | `balance` 1 |
| S09 | ossature | 1 | 1 | 1 | 0 | 0 | — | `balance` 1 → 0,15 (pendule `pose` puis `amortit`) |
| S10-S11 | ossature | 1 | 1 | 1 | 0 | 0 | — | `balance` 0,15 |
| S12 | ossature | 1 | 1 | 1 | 0 → 1 | 0 → 1 | look `orage` puis `coucher` | 0 |

## Par chapitre
- **C1 (S01-S03)** : S01 plan large de la ville, les étages tombent l'un sur l'autre (`etages` sur « empiles »), caméra qui monte avec la pile (`hautPile`), sous le hook ; la tour est complète avant « gratte-ciel » ; Mondo 1 surgit sur le toit. S02 caméra en coupe du sol (`REPERES_SOL`) : la tour s'enfonce sur « enfonce » (`argileEcrasee`), penche sur « penche ». S03 les pieux descendent un par un sur « pieux » jusqu'au rocher sur « rocher » (clacs), radier sur « dalle », la tour se redresse.
- **C2 (S04-S06)** : S04 coupe des étages du bas : fissures et poussière sur « écrasent » (`Fissures`, `Poussiere`), puis l'ossature d'acier monte de bas en haut sur « ossature » (clangs). S05 plan large : `Vent` sur « vent », la tour plie sur « roseau », puis coupe : le noyau monte sur « noyau » et la tour se redresse. S06 plongée sur le sommet : `Tourbillons` (`vue` 'dessus' ou 'deux') sur « tourbillonne », la tour tremble sur « secoue ».
- **C3 (S07-S09)** : S07 trois quarts sur le haut de la tour : `forme` sur « arrondis » et « affines », les tourbillons se brisent. S08 bureau du sommet en coupe, serré sur 2-3 employés qui titubent (`tangue` sur « balance »), café qui se renverse, Mondo 2 vert sur « mer ». S09 caméra FIXE en coupe sur l'atrium : la sphère descend sur « boule » (`pose`), « 660 T » sur « 660 », puis la tour penche (`balance`) et la boule part de l'autre côté sur « autre » (`amortit`) — ajoute un repère visuel fixe (bord du cadre, ligne verticale de l'habillage ou la ville en fond) pour que le contre-temps saute aux yeux ; la tour se calme ; AMORTISSEUR sur « amortisseur » ; Mondo 3 émerveillé.
- **C4 (S10-S12)** : S10 gros plan du robinet qui crachote sur « robinet », puis coupe haute de la gaine : les pompes s'allument de bas en haut sur « pompes », l'eau monte par paliers, retour au robinet qui coule. S11 coupe des ascenseurs : le câble unique s'étire sur « câble » et lâche une fibre sur « lourd », bascule vers les deux gaines et le palier sur « mi-hauteur » (ding), SKY LOBBY. S12 vitres qui se posent étage par étage sur « vitres », éclair sur « paratonnerre » (look `orage` bref), puis sur « Félicitations » recul sur la tour finie au coucher (`lumieres`), Mondo 4 sur le toit, content. **Dernière image** : la tour entière ET grande (au moins 35 % de la largeur, du pied au sommet ou presque), la ville au coucher, aucun vide, Mondo d'au moins 150 px (cadre-le en incrustation près du sommet si la tour entière le rend trop petit).
