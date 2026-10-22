# Vidéo 18 « Comment une dalle de béton devient un pas de tir » (série CHANTIERS, format problème → solution) — contrat commun des agents

## Le but
Un short vertical d'environ **70 s** (1080×1920, 30 i/s), fin de marque comprise, pour « Le Monde en Blocs », série **CHANTIERS** (pastille `SERIE_CHANTIERS`). Il reprend le format **problème → solution** des vidéos 14 (`src/blocs/maison/`) et 17 (`src/blocs/gratteciel/`) : chaque « Mais… » montre ce qui casse, chaque « Alors tu… » pose la pièce qui répare, avec un « clac ». **Un seul décor : le pas de tir au bord de l'océan, avec la fusée au centre, en bloc-diagramme coupé. Il se complète sous nos yeux.** Seuls S10 et S11 (le hangar, le crawler, la route) et le globe de S12 ont leur propre décor.

À lire avant de travailler :
- ce contrat ;
- `src/blocs/pasdetir/STORYBOARD.md` (il fait foi pour chaque plan) ;
- `src/blocs/pasdetir/decors/fusee.ts` et `decors/SuitFusee.tsx` (cotes et mouvement PARTAGÉS de la fusée) ;
- `src/blocs/notices/kit.md` ;
- `src/blocs/pasdetir/timing.ts` ;
- les notices nommées dans ton brief.

Modèle le plus proche : `src/blocs/gratteciel/` (contrat, briques, tests, `stills.mjs`).

## Décisions (elles priment sur tout)
- L'utilisateur a validé le storyboard et la voix le 22/10/2026. Personne ne lui pose de question : chacun tranche et note ses choix dans son rapport.
- **Budget de tokens très serré.** Va droit au but, fais deux itérations d'images au plus et un rapport court. La qualité d'image ne prend aucun raccourci visible : c'est l'identité de la chaîne.
- **Anti-clignotement (non négociable).** Jamais deux faces coplanaires : décale d'au moins 2 cm, plus quand la caméra est loin, et mets `polygonOffset` sur les incrustations. Deux briques ne dessinent jamais dans le même plan.
- **Aucun blanc pur.** La fusée est gris clair chaud (#c8c4b8 au plus), avec des bandes sombres et orangées. Le béton est gris chaud (#a9a49a à #c0bbb0). La vapeur et les nuages restent sous #e4e0d8 et prennent des ombres. La flamme est jaune-orange, avec un cœur crème, jamais blanc saturé. Vérifie toujours sur le plan éclairé.
- **Raccords.** La fusée bouge (elle se pose, tremble, bascule, décolle) UNIQUEMENT par `EtatFusee` / `transformFusee` / `pointFusee` / `SuitFusee`, qui sont figés. Tout ce qui la touche passe par ces fonctions et vise les cotes de `FUSEE` : sa flamme, les bras de la tour sur `FUSEE.accroches`, les pinces autour de sa base, le halo d'hydrogène sous `FUSEE.tuyeres`. Personne ne recode son propre mouvement de fusée.
- Mondo intervient à 4 moments : S01, S05, S09 et S12. Ce sont les CHAPITRES qui le posent, avec `src/blocs/marque/guide/` (notice `mondo.md`).
- La voix est faite (`public/blocs/pasdetir/voix/L01…L12.wav`, `voix.json`). N'appelle jamais ElevenLabs et ne lis jamais `.env`. Tout se fait gratuitement et en local. Aucun texte sur les décors.
- **Seul l'assemblage vide les dossiers Temp de Remotion**, parce que d'autres agents rendent en même temps. Les `stills.mjs` empaquettent dans leur propre dossier `out/blocs/pasdetir/<brique>/_bundle`, puis le suppriment.

## Les plans
Voir `STORYBOARD.md`. Mots clés pour `motDe` :

| Plan | Phrase | Mots clés |
|---|---|---|
| S01 | L01 | « poses », « dalle », « tir » |
| S02 | L02 | « décollage », « pulvérise », « mitraillent » |
| S03 | L03 | « creuses », « tranchée », « déflecteur », « côté » |
| S04 | L04 | « bruit », « vibrations », « casser » |
| S05 | L05 | « inondes », « million », « nuage », « vapeur », « fumée » |
| S06 | L06 | « remplir », « dernière », « tour », « bras » |
| S07 | L07 | « métal », « foudre », « paratonnerres » |
| S08 | L08 | « moteur », « travers », « pinces », « lâchent », « fond » |
| S09 | L09 | « hydrogène », « exploser », « cierges », « brûlent » |
| S10 | L10 | « amener », « milliers », « chenilles », « piéton » |
| S11 | L11 | « poids », « goudron », « cailloux », « encaissent » |
| S12 | L12 | « océan », « équateur », « tourne », « élan », « Félicitations », « tir » |

Hook dès l'image 0 : **« UNE DALLE → / UN / PAS DE TIR »**. « PAS DE TIR » est le mot-clé, il claque sur `motDe('L01', 'tir')`.

## Cotes
Conventions : 1 unité = 1 m ; +Y en haut ; dessus de la dalle à y = 0 ; la caméra regarde la coupe depuis +Z ; l'est et l'océan sont vers +X.

### Fusée (`decors/fusee.ts`)
- Axe en (0, ·, −10) ; diamètre 6 m ; bas des tuyères à y = 0 ; jupe des moteurs jusqu'à y = 3 ; coiffe à y = 62.
- 3 tuyères (`FUSEE.tuyeres`).
- La bascule de S08 se fait vers −X, autour du bord −X de la base. Le décollage suit `DECOLLAGE_MAX` × u².

### Terrain (bloc-diagramme coupé au plan z = 0)
- Emprise : x ∈ [−90, 70], z ∈ [−120, 0], jusqu'à y = −30. La face z = 0 est la coupe : sable clair en haut, calcaire coquillier, argile verte, nappe d'eau en bleu sombre vers −25.
- Côté +X : une plage en pente de x = 55 à x = 70, puis l'**océan** jusqu'à l'horizon (x > 60). L'océan n'est pas coupé.
- Le reste : végétation basse de Floride (broussailles, palmiers nains), une clôture lointaine.

### Dalle, tranchée et table de lancement
- **Dalle de béton** : x ∈ [−30, 30], z ∈ [−40, 0], épaisse de 2 m (y −2 à 0).
- **État `tranchee` = 0** : la dalle est pleine et la fusée est posée dessus.
- **Tranchée** : x ∈ [−55, 8], z ∈ [−17, −3], fond à y = −14. Elle débouche à x = −55 dans un fossé ouvert en pente : c'est là que sortent la flamme et la vapeur.
- **Table de lancement** : dalle épaisse x ∈ [−8, 8], z ∈ [−18, −2], y −2 à 0, percée d'un trou x ∈ [−4, 4], z ∈ [−14, −6] sous les tuyères. Elle porte sur 4 piliers massifs posés au fond de la tranchée, en x = ±7 et z = −15 / −5.
- **Écorché** (`ecorche` = 1) : on retire la bande de terrain et de dalle z ∈ [−2,5, 0], x ∈ [−55, 8], y ∈ [−14, 0]. La coupe montre alors la tranchée, les piliers et le déflecteur de profil.
- **Déflecteur** : rampe d'acier en coin sous le trou, du sommet (x = 4, y = −2,5) jusqu'à (x = −10, y = −13,5), sur toute la largeur de la tranchée. Il renvoie la flamme vers −X.

### Équipements
- **Tour ombilicale** : emprise x ∈ [9, 17], z ∈ [−14, −6], posée sur la dalle. 14 niveaux de 5 m, soit 70 m. Treillis d'acier rouge brique ou gris, ascenseur, passerelles.
- **Bras de la tour** : 3 bras à y = 20, 38 et 54. Ils pivotent depuis la face x = 9 de la tour et se branchent sur `pointFusee(FUSEE.accroches[i], etat)`, côté +X de la fusée. Ils se replient au décollage.
- **Pinces (bras de maintien)** : 4 pinces posées sur la table, autour de la base, à 4,5 m de l'axe, en (±4,5, 0, −10) et (0, 0, −10 ± 4,5). Hauteur 3 m. Elles serrent la jupe.
- **Cierges** (allumeurs d'hydrogène) : 2 mâts courts de 4 m sur la table, en (−6, 0, −13,5) et (6, 0, −13,5). Leurs gerbes d'étincelles visent le dessous des tuyères.
- **Paratonnerres** : 3 mâts de 90 m, sur le terrain, en (−40, 0, −50), (40, 0, −50) et (0, 0, −85). Ils sont reliés à leur sommet par des câbles en chaînette. Ils sortent du sol en télescope (`sortie`).

### Scènes à part (brique crawler)
- **S10** : hangar d'assemblage, route du crawler, crawler, piéton.
- **S11** : coupe de la route.
- Elles ne rendent PAS le terrain du pas de tir.
- **Crawler** : 40 × 35 m sur 4 paires de chenilles. Son pont supérieur porte une **plateforme mobile** grise (x ∈ [−12, 22], z ∈ [−22, 2] dans le repère du pas de tir, haute de 7 m). Les `children` du `Crawler` sont dessinés dans le repère du pas de tir, avec le dessus de la plateforme à y = 0. Le chapitre y pose `Fusee` et `TourOmbilicale` aux mêmes cotes que sur le pas de tir.

### Personnages
- Humains : `src/blocs/persos/` (hauteur 1,9 m), avec les tenues existantes (`ouvrierChantier` avec casque pour le piéton technicien).
- Mondo : `taille` ≈ 2 à 4 près de la fusée, plus grand en plan large.

## Qui fait quoi
Chacun ne touche qu'à SES fichiers : jamais `src/Root.tsx`, `timing.ts`, `decors/fusee.ts`, `decors/SuitFusee.tsx`, ni le fichier d'un autre.

| Agent | Fichiers | Exports (noms imposés) | Test (déjà déclaré dans Root) |
|---|---|---|---|
| fusee | `decors/Fusee.tsx` + `decors/fusee/` | voir ci-dessous | `PasDeTirTestFusee` |
| site | `decors/Site.tsx` + `decors/site/` | voir ci-dessous | `PasDeTirTestSite` |
| equipements | `decors/Equipements.tsx` + `decors/equipements/` | voir ci-dessous | `PasDeTirTestEquipements` |
| crawler | `decors/Crawler.tsx` + `decors/crawler/` | voir ci-dessous | `PasDeTirTestCrawler` |
| effets | `objets/Effets.tsx` + `objets/effets/` | voir ci-dessous | `PasDeTirTestEffets` |
| habillage | `Habillage.tsx` + `habillage/*` | voir ci-dessous | `PasDeTirTestHabillage` |
| sons | `audio/pasdetir_sons.py`, `public/blocs/pasdetir/son/*`, `src/blocs/pasdetir/sons.json`, `audio/pasdetir_mix.py` | bruitages + musique (voir plus bas) | — |
| chapitre Cn | `chapitres/Cn.tsx` + `chapitres/cn/*` | `Cn` (f = image globale), `CUES_Cn` | `PasDeTirCn`, `PasDeTirCnHabille` |

### fusee
- `Fusee`. Props :
  - `f` ;
  - `etat: EtatFusee`, appliqué en interne avec `SuitFusee` ;
  - `boulons` 0…1 : des boulons et des plaques sautent de la jupe en S04 ;
  - `coupe` 0…1 : la moitié avant (z > axe) s'ouvre et montre les réservoirs, oxygène bleu pâle en haut et hydrogène en bas ;
  - `remplissage` 0…1 : niveau des réservoirs, avec une légère ébullition ;
  - `moteurs` 0…1 : lueur des tuyères ;
  - `givre` 0…1 : fine pellicule de givre sur les réservoirs pleins.
- `REPERES_FUSEE` : caméras `pied`, `entiere`, `coupe`, `tuyeres`.

### site
- `SolPasDeTir`. Props :
  - `f` ;
  - `tranchee` 0…1 : la tranchée se creuse ; la table et les piliers apparaissent ;
  - `ecorche` 0…1 ;
  - `deflecteur` 0…1 : la rampe se pose, avec un clac ;
  - `cratere` 0…1 : en S02, avant la tranchée, la dalle autour de la fusée se fend, se soulève en blocs et laisse un cratère fumant ;
  - `eauTranchee` 0…1 : nappe d'eau au fond de la tranchée, pour S05 ;
  - `look` : `jour` / `orage` / `coucher` (le look fourni contient soleil, ciel et brume) ;
  - `sansOcean` (booléen).
- `LOOKS_SITE`, `REPERES_SITE` : caméras `large`, `dalle`, `coupe`, `tranchee`, `plage`, `final`.

### equipements
- `TourOmbilicale` : `f`, `monte` 0…1 (niveau par niveau, avec un rebond), `bras` 0…1 (les bras pivotent et se branchent avec un clac), `retrait` 0…1 (repli au décollage), `etat: EtatFusee` (pour viser les accroches).
- `Pinces` : `f`, `ferme` 0…1, `ouvre` 0…1, `etat`.
- `Cierges` : `f`, `allume` 0…1. Les étincelles en blocs jaunes jaillissent en gerbe sous les tuyères.
- `Paratonnerres` : `f`, `sortie` 0…1, `frappe` 0…1 (lueur sur le mât touché, le mât `(40, 0, −50)`).
- `REPERES_EQUIPEMENTS`.

### crawler
- `Crawler` : `f`, `roule` 0…1 (chenilles et galets qui défilent, léger tangage), `children`.
- `Hangar` : `f`, `ouvre` 0…1. Hangar d'assemblage géant de 160 m, porte verticale en panneaux qui coulissent vers le haut.
- `Chenillard` : la route du crawler, deux voies de galets gris-beige séparées par une bande d'herbe, entre marais et palmiers.
- `CoupeRoute` : bloc-diagramme coupé de la route, à part. Props `f`, `goudron` 0…1 (couche de goudron noire), `fend` 0…1 (le goudron se fend et s'écrase sous une chenille), `galets` 0…1 (les couches de galets ronds de rivière se posent par lits), `passe` 0…1 (une chenille du crawler passe dessus).
- `Pieton` : technicien qui marche et double le crawler. Il utilise la brique humain, `ouvrierChantier`, en casque.
- `REPERES_CRAWLER` : caméras `hangar`, `route`, `pieton`, `coupeRoute`.

### effets
- `Flamme` : `f`, `etat: EtatFusee`, `force` 0…1, `mode` : `libre` / `dalle` (éclate en couronne sur la dalle) / `deflecteur` (plonge dans le trou, glisse sur la rampe et ressort par le bout de la tranchée en x = −55), `toussote` 0…1 (la tuyère 2 crachote par à-coups, avec des flammes inégales).
- `Debris` : `f`, `t` 0…1. Des blocs de béton jaillissent du cratère ; certains rebondissent sur la fusée avec une étincelle.
- `OndesSon` : `f`, `force` 0…1, `eteint` 0…1. Des anneaux translucides montent depuis la base.
- `Deluge` : `f`, `debit` 0…1. Des jets d'eau en gerbe jaillissent tout autour de la table et des tuyaux sur les bras, et l'eau tombe en rideau dans la tranchée.
- `Vapeur` : `f`, `quantite` 0…1, `sortie` : `base` / `tranchee` / `les2`. Énorme nuage moutonnant en blocs, qui gonfle et se déroule.
- `Hydrogene` : `f`, `fuite` 0…1 (halo bleuté qui ondule sous les tuyères), `brule` 0…1 (petites flammes bleu-orange qui le consument).
- `EclairPasDeTir` : depuis le ciel vers un point donné, avec `t` 0…1. Reprend `Eclair` des effets du gratte-ciel si c'est possible.
- `GlobeElan` : `f`, `rotation` 0…1, `fleche` 0…1. Reprend le globe de `src/blocs/geo/`, avec l'équateur marqué, un point sur la Floride et un sur Kourou, et une grosse flèche vers l'est.

### habillage
Il réutilise `gratteciel/habillage/index` et `maison/habillage/index`, SANS les modifier.
- `Habillage` : hook « UNE DALLE → / UN / PAS DE TIR », pastille CHANTIERS, sous-titres L01-L12, filigrane, calques fixes.
- `CALQUES_GLOBAUX`, `POSITIONS_DEFAUT`.
- `EtiquetteNom` : « DÉFLECTEUR », « TOUR OMBILICALE », « BRAS DE MAINTIEN », chacun sur son mot, position pilotable.
- `EtiquetteChiffre` : « 1 000 000 L » sur « million », « 1,6 KM/H » sur « piéton », « +460 M/S » sur « élan ».
- Positions pilotables par props `position…(f)`, que l'assemblage branche depuis les chapitres.

### Chapitres
**4 chapitres** : C1 (S01-S03), C2 (S04-S06), C3 (S07-S09), C4 (S10-S12).

Les index `decors/index.ts` et `objets/index.ts` sont PARTAGÉS : on n'y AJOUTE que ses lignes, sans le réécrire. Chaque agent de brique écrit sa notice `src/blocs/notices/<brique>-pasdetir.md` et UNE ligne dans `src/blocs/CATALOGUE.md`.

## Son (agent sons, Sonnet)
Reprendre au maximum `audio/gratteciel_sons.py` et `audio/maison_sons.py` : clacs leitmotiv, musique « tuto chill », béton, eau, tonnerre.

Nouveaux sons :
- la fusée qui se pose (clac lourd) ;
- la mise à feu et le grondement des moteurs ;
- le béton qui explose et les éclats qui ricochent sur du métal ;
- la pelleteuse et le creusement, la rampe d'acier posée (clang) ;
- la flamme déviée (souffle) ;
- le bruit énorme et sourd, les boulons qui sautent (ping) ;
- le déluge (torrent) et la vapeur (sifflement) ;
- les réservoirs qui gargouillent ;
- la tour qui monte (clangs) et les bras hydrauliques ;
- l'orage et l'éclair ;
- le moteur qui toussote (pétarades), la fusée qui bascule, puis un effet de rembobinage ;
- les pinces (clamp) ;
- les étincelles (crépitement) et les petites flammes (fwoosh) ;
- la porte du hangar ;
- les chenilles lentes et lourdes (cliquetis grave) et les pas du piéton ;
- le goudron qui craque et les galets (crunch) ;
- le whoosh du dézoom vers le globe ;
- le décollage final (grondement qui monte).

Musique générée depuis `timing.ts`, avec une relance sur chaque « Alors » (L03, L05, L06, L07, L08, L09, L11) et une fin chaleureuse. **Après tout changement de minutage, régénérer la musique SANS `--cache`.** Mixage `audio/pasdetir_mix.py` sur le modèle de `audio/gratteciel_mix.py`.

## Vérifier, écran, goûts, code
Identiques au contrat de la vidéo 14 (`src/blocs/maison/CONTRAT.md`, sections « Vérifier son travail », « Goûts de l'utilisateur », « Organisation de l'écran », « Conventions de code », « Pièges connus ») : les lire là-bas.

Rappels :
- Images fixes groupées en UN lancement (`stills.mjs` sur le modèle de ceux de `out/blocs/gratteciel/`), bundle dans ton propre dossier, supprimé à la fin.
- Sorties dans `out/blocs/pasdetir/<brique>/`, avec une `planche.png`.
- `--gl=angle`, `--concurrency=2`, et `npx tsc --noEmit -p .` avant chaque rendu.
- Bande des sous-titres y ≈ 1180-1420 libre de visages et de l'action.
- Aucun numéro d'image en dur.
- Jamais de `cd` dans un sous-dossier.
- Sous Windows, importer `'../habillage/index'`.
