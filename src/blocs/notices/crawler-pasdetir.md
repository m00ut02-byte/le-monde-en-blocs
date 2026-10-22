# Brique « crawler » — vidéo 18 (pas de tir), scènes S10 et S11

Import : `import { Crawler, CRAWLER, Hangar, HANGAR, Chenillard, ROUTE, CoupeRoute, COUPE_ROUTE, Pieton, REPERES_CRAWLER, LOOK_CRAWLER, camSuit } from '../decors/Crawler'` (aussi via `decors/index`).
Banc : `PasDeTirTestCrawler` (`tests/TestCrawler.tsx`), images `out/blocs/pasdetir/crawler/` (`stills.mjs`, `planche.png`).

## Crawler
`<Crawler f roule avance? at? yaw?>{children}</Crawler>`
- 40 × 35 m, 4 trains de 2 chenilles à patins (46 patins instanciés par chenille), barbotins à moyeux jaunes qui tournent, vérins jaunes, caisson gris, cabines vitrées aux coins avant-droit et arrière-gauche (gyrophares qui pulsent), garde-corps jaunes, cheminées.
- `at` = centre du crawler AU SOL ; il avance vers +Z (yaw 0). `roule` 0…1 : tangage/roulis/rebond léger + gyrophares.
- `avance` (m parcourus) : passe le MÊME déplacement que celui donné à `at`, sinon les patins glissent. Défaut `f × CRAWLER.vitesse × roule` (saute si roule varie).
- `CRAWLER.vitesse` = 1,6 km/h = 0,0148 m/image. Le crawler ne sort pas du hangar en 10 s à cette vitesse : le banc accélère ×40 dans le plan large (illisible de si loin), vitesse réelle au ras du sol.
- Plateforme mobile grise de 7 m dans le repère du pas de tir : x ∈ [−12, 22], z ∈ [−22, 2], dessus y = 0, trou des flammes x ∈ [−4, 4], z ∈ [−14, −6]. Les `children` sont dans ce repère (Fusee à (0, ·, −10), TourOmbilicale x ∈ [9, 17]) et tanguent avec le pont. Dessus de la plateforme à `CRAWLER.hauteurPlateforme` = 13,43 m du sol ; le centre du crawler est en (5, −10) du repère pas de tir.

## Hangar
`<Hangar f ouvre at />` : 160 × 160 × 160 m gris clair chaud, façade sur `at` (face +Z), porte 46 × 140 m en 7 panneaux qui montent (le plus bas d'abord, rangés derrière en haut, vibration pendant la course), intérieur sombre, bande bleue verticale à gauche de la porte, aile basse à gauche. Aucun texte. Scène S10 : `REPERES_CRAWLER.hangar` = [0, 0, −60].

## Chenillard
`<Chenillard f vegetation? />` : voies de galets x ∈ [−20, −8] et [8, 20] (dessus y = 0,35), bande d'herbe au milieu, bordures, herbe sèche, mares du marais (hauteurs toutes différentes), 70 palmiers en blocs qui ondulent, buissons, lisière lointaine. Route de z = −100 à +900.

## Pieton
`<Pieton f at yaw? debut? graine? tourne? />` : brique humain, tenue `ouvrierChantier` (casque), action `marche` (≈ 0,97 m/s : deux fois le crawler), immobile vivant avant `debut`. Départ conseillé `REPERES_CRAWLER.pietonDepart` (crawler en z = 0), il marche vers la caméra « pieton ». Brique humain NON modifiée.

## CoupeRoute (S11, scène à part)
`<CoupeRoute f goudron fend galets passe />` : bloc coupé x ∈ [−14, 14], z ∈ [−7, 0] ; calcaire, sable, cailloutis, surface.
- `goudron` : tuiles noires 1 × 1 posées de gauche à droite.
- `fend` : 0 → 0,3 une chenille (avec train et vérin) arrive au centre ; 0,3 → 1 le goudron se fend, s'enfonce sous elle, bourrelet autour, éclats qui sautent.
- `galets` : 0 → 0,2 la chenille repart à droite, les tuiles cassées s'envolent ; puis 3 lits de galets ronds tombent l'un après l'autre en balayant de gauche à droite (rebond).
- `passe` : la chenille traverse de x = −24 à +24, les galets sous elle s'enfoncent à peine.

## Caméras et lumière
`LOOK_CRAWLER` (ciel de Floride). `REPERES_CRAWLER.cameras` : `hangar` (plan large), `route` (drone 3/4), `pieton` (ras du sol), `coupeRoute`. `route` et `pieton` sont données pour un crawler en z = 0 : `camSuit(cam, zCrawler)`.

## Défauts connus
- Plan large : le crawler est petit sous le hangar de 160 m (voulu, échelle) ; le piéton n'y est pas lisible : le gag se joue sur la caméra `pieton`.
- Caméra `route` non vérifiée en image.
