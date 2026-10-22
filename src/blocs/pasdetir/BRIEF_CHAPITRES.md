# Vidéo 18 (pas de tir) — brief commun des 4 chapitres

À lire après `CONTRAT.md` et `STORYBOARD.md`. Les règles de vitesse de `src/blocs/PROCESS.md` s'appliquent : une passe, pas de retouche évitable.

**Budget très serré : va droit au but, fais deux itérations d'images au plus et un rapport court.**

Le format est problème → solution. Modèles : `src/blocs/gratteciel/chapitres/` (le plus récent, même structure `chapitres/cn/plans.tsx`) et `src/blocs/maison/chapitres/`. Chaque pièce se pose PILE sur son mot avec un « clac », les coupes sont franches et le débit est vif.

## Briques
Elles sont faites : ne les modifie pas. Importe depuis `../decors/index` et `../objets/index`, lis les notices et regarde les planches.

- **Fusée** : `Fusee`, `REPERES_FUSEE`, `RESERVOIRS_FUSEE`.
  - Notice `fusee-pasdetir.md`, planche `out/blocs/pasdetir/fusee/planche.png`.
  - Elle est longue et fine (62 × 6 m). En vertical, cadre-la soit entière, soit serrée sur la base. Les réservoirs en `coupe` se lisent en plan moyen sur le corps.
  - Une retouche est en cours (marques de roulis, givre) : l'API ne change pas.
- **Mouvement de la fusée** : `EtatFusee`, `SuitFusee`, `pointFusee` dans `decors/fusee.ts`. UN SEUL `EtatFusee` par instant, passé à TOUTES les briques qui le prennent : `Fusee`, `Flamme`, `TourOmbilicale`, `Pinces`.
- **Site** : `SolPasDeTir`, `LOOKS_SITE`, `REPERES_SITE`, `COTES_SITE`.
  - Notice `site-pasdetir.md`, planche `out/blocs/pasdetir/site/planche.png`.
  - La tranchée n'est visible que par l'écorché, ouvert à z = −3.
  - Le cratère est ignoré si `tranchee` > 0.
  - Ne pose JAMAIS `<Mer>` dans la même scène.
- **Équipements** : `TourOmbilicale`, `Pinces`, `Cierges`, `Paratonnerres`, `REPERES_EQUIPEMENTS`.
  - Notice `equipements-pasdetir.md`, planche `out/blocs/pasdetir/equipements/planche.png`.
  - Les bras sont télescopiques et suivent la fusée : il faut `retrait` = 1 AVANT toute bascule ou tout décollage.
  - Filme les bras de face ou de trois quarts gauche : la tour les cache depuis +X.
  - La lueur du mât frappé tire vers le blanc : garde `frappe` ≤ 0,6 et vérifie l'image.
- **Crawler** : `Crawler`, `Hangar`, `Chenillard`, `CoupeRoute`, `Pieton`, `REPERES_CRAWLER`, `CRAWLER`, `camSuit`.
  - Notice `crawler-pasdetir.md`, planche `out/blocs/pasdetir/crawler/planche.png`.
  - Le dessus de la plateforme est à 13,43 m du sol ; les `children` sont dans le repère du pas de tir.
  - À vitesse réelle, le crawler n'avance presque pas : on accélère le plan large du hangar en douce (comme le banc), mais le gag du piéton se joue à vitesse vraie.
- **Effets** : `Flamme`, `Debris`, `OndesSon`, `Deluge`, `Vapeur`, `Hydrogene`, `EclairPasDeTir`, `GlobeElan`.
  - Notice `effets-pasdetir.md`, planche `out/blocs/pasdetir/effets/planche.png`.
  - Une retouche est en cours (vapeur, flamme dans la tranchée, déluge) : l'API ne change pas, seule l'image s'améliore.
- **Mondo guide** : `src/blocs/marque/guide/`, notice `mondo.md`. Il intervient à 4 moments :
  - S01 : il surgit sur la dalle à côté de la fusée ;
  - S05 : surpris dans le nuage de vapeur ;
  - S09 : émerveillé devant les étincelles ;
  - S12 : il salue, et reste jusqu'à la fin.
- **Habillage** : `src/blocs/pasdetir/Habillage.tsx`. Il est fait, ne le modifie pas.
  - Ses étiquettes sont dans le tiers haut, vers y = 330-380 : DÉFLECTEUR (S03), 1 000 000 L (S05), TOUR OMBILICALE (S06), BRAS DE MAINTIEN (S08), 1,6 KM/H (S10), +460 M/S (S12).
  - Tu peux exporter `POSITION_DEFLECTEUR_C1`, `POSITION_MILLION_C2`, `POSITION_TOUR_C2`, `POSITION_PINCES_C3`, `POSITION_VITESSE_C4` et `POSITION_ELAN_C4` (type `PositionNom` : `(f) => { x, y, pointe? }`, où `pointe` est le point visé à l'écran). L'assemblage les branchera.
  - Garde le tiers haut lisible derrière l'étiquette.
- **Sons** : `src/blocs/pasdetir/sons.json` (`repere_s`, gain conseillé).
  - Image du repère = événement − round(repere_s × 30).
  - La musique est déjà calée : tes `CUES_Cn` sont les bruitages et les ambiances.
  - `rembobinage` se joue à −14 dB.

## Règles qui évitent les retouches (leçons des vidéos 14 à 17)
- **Anti-clignotement** : jamais deux faces coplanaires. Tout ce que tu ajoutes (Mondo, accessoires) se pose à +2 cm au moins.
- **Pas de blanc brûlé** : fusée, vapeur, béton, éclair. Vérifie chaque plan sur son image la plus lumineuse.
- **Le sujet remplit le cadre** :
  - La fusée fait 10 fois sa largeur. Alterne les plans larges (fusée entière + pas de tir, pour les gros événements) et les plans serrés (base, tranchée en écorché, pinces, tuyères), où le sujet fait au moins 50 % de la largeur.
  - Il faut de la matière en haut ET en bas, et aucun grand vide de ciel uni : en vertical, le bas du cadre peut montrer la coupe du terrain, comme à la vidéo 14.
- Bande des sous-titres (y ≈ 1180-1420) : aucun visage ni action clé pendant la voix. Mondo n'y entre jamais et mesure au moins 150 px.
- **Rebobinages (S02, S08)** : un effet « rewind » rapide de 10 à 14 images. L'image recule en accéléré, avec des lignes de balayage légères ou une teinte froide, puis repart sur l'état propre. Ce doit être lisible et drôle, sans flash blanc.
- **Avant ton rapport, regarde ton chapitre EN MOUVEMENT** (rendu vidéo basse définition). Vérifie :
  - les raccords entre les plans (même état cumulatif, ci-dessous) ;
  - les objets qui traversent la caméra ;
  - les clignotements.
- **Seul l'assemblage vide les dossiers Temp de Remotion.** Ton `stills.mjs` empaquette dans `out/blocs/pasdetir/cN/_bundle`, puis le supprime. `--gl=angle --concurrency=2`. Jamais de `cd` dans un sous-dossier.

## État cumulatif du pas de tir
Chaque plan part de l'état final du plan précédent. « → » signifie que la valeur change pendant le plan, calée sur le mot.

| Plan | look | tranchee / ecorche / deflecteur | tour (monte / bras / retrait) | paratonnerres | pinces | fusée | effets |
|---|---|---|---|---|---|---|---|
| S01 | jour | 0 / 0 / 0 | absente | absents | absentes | `pose` 0 → 1 sur « poses » | — |
| S02 | jour | 0 / 0 / 0, `cratere` 0 → 1 sur « pulvérise » | absente | absents | absentes | `moteurs` 1, `decolle` ≈ 0,02, `tremble` | `Flamme` `dalle` sur « décollage », `Debris` sur « mitraillent » ; rebobinage à la fin → `cratere` 0 |
| S03 | jour | 0 → 1 / 0 → 1 / 0 → 1 (clac sur « déflecteur ») | absente | absents | absentes | posée | essai : `Flamme` `deflecteur` sur « côté » |
| S04 | jour | 1 / 1 / 1 | absente | absents | absentes | `moteurs` 1, `tremble` 0 → 1, `boulons` sur « casser » | `Flamme` `deflecteur`, `OndesSon` sur « bruit » |
| S05 | jour | 1 / 1 / 1, `eauTranchee` 0 → 1 | absente | absents | absentes | `tremble` 1 → 0,1 | `Deluge` sur « inondes », `OndesSon` `eteint`, `Vapeur` qui gonfle jusqu'à « nuage » |
| S06 | jour | 1 / 1 / 1 | `monte` 0 → 1 sur « tour », `bras` 0 → 1 sur « bras » | absents | absentes | moteurs éteints ; `coupe` 1, `remplissage` 1 → 0,3 sur « remplir », puis remonte à 1 dès que les bras sont branchés ; `givre` | — |
| S07 | orage | 1 / 1 / 1 | 1 / 1 / 0 | `sortie` 0 → 1 sur « paratonnerres » | absentes | `coupe` 0 | `EclairPasDeTir` vers la coiffe sur « foudre » (il frôle), puis l'éclair suivant frappe le mât (40, 0, −50) |
| S08 | jour | 1 / 1 / 1 | `retrait` 1 | 1 | `ferme` 0 → 1 sur « pinces », `ouvre` 0 → 1 sur « fond » | `toussote` sur « moteur », `bascule` 0 → 1 sur « travers », rebobinage, puis poussée pleine | `Flamme` `deflecteur` |
| S09 | jour | 1 / 1 / 1 | `retrait` 1 | 1 | `ferme` 1 | moteurs éteints, puis lueur | `Hydrogene` `fuite` sur « hydrogène », `Cierges` `allume` sur « cierges », `brule` sur « brûlent » |
| S10 | (scène crawler) | — | sur le crawler : 1 / 0 / 1 | — | — | sur le crawler, posée | — |
| S11 | (coupe de route) | — | — | — | — | — | — |
| S12 | globe, puis coucher | 1 / 1 / 1 | `retrait` 1 | 1 | `ouvre` 1 | `decolle` 0 → ~0,5 | `Flamme` `deflecteur`, `Deluge`, `Vapeur` `les2`, `Cierges` |

## Par chapitre
- **C1 (S01-S03)**
  - S01 : plan large de trois quarts. La fusée descend et se pose sur la dalle nue au bord de l'océan, sous le hook (tiers haut libre), avec un clac sur « poses ». Mondo 1 surgit sur la dalle.
  - S02 : plan moyen de la base. Mise à feu sur « décollage », la dalle se fend en cratère sur « pulvérise », les débris mitraillent la fusée sur « mitraillent ». Rebobinage rapide.
  - S03 : vue en coupe (écorché). La tranchée se creuse sur « creuses », la table et les piliers apparaissent, le déflecteur se pose avec un clac sur « déflecteur ». Essai : la flamme plonge, glisse sur la rampe et sort par le bout sur « côté ». La caméra recule pour montrer la sortie.
- **C2 (S04-S06)**
  - S04 : base de la fusée. Les anneaux de bruit montent sur « bruit », la fusée tremble et des boulons sautent sur « casser ».
  - S05 : plan large. Les gerbes du déluge jaillissent sur « inondes », les anneaux s'éteignent, un énorme nuage de vapeur gonfle. C'est le plan « waouh » : le nuage remplit le bas et le milieu du cadre. Mondo 2 surpris dans le nuage sur « nuage ».
  - S06 : plan moyen de la fusée en coupe. Les réservoirs baissent sur « remplir », la tour monte niveau par niveau à côté sur « tour », les bras se branchent avec un clac sur « bras », les réservoirs remontent.
- **C3 (S07-S09)**
  - S07 : plan large sous l'orage. L'éclair vise la coiffe sur « foudre ». Les 3 paratonnerres sortent du sol en télescope sur « paratonnerres », et l'éclair suivant frappe un mât.
  - S08 : base, de trois quarts. Un moteur toussote sur « moteur », la fusée bascule vers −X sur « travers » (gag, en plan plus large pour voir la bascule), rebobinage. Les pinces se referment sur la jupe avec un clac sur « pinces », la poussée monte (flamme pleine), les pinces s'ouvrent en grand sur « fond ».
  - S09 : très serré sous les tuyères, par l'écorché. Le halo d'hydrogène ondule sur « hydrogène », les cierges crachent leurs gerbes sur « cierges », l'hydrogène brûle en petites flammes sur « brûlent ». Mondo 3 émerveillé.
- **C4 (S10-S12)**
  - S10 : le hangar s'ouvre et le crawler sort avec la fusée et la tour (plan large accéléré). Coupe sur un plan bas de trois quarts, avec le crawler ET la fusée dessus dans le cadre : le piéton entre et le double tranquillement sur « piéton ». Le cadre doit montrer les chenilles, la plateforme et au moins le bas de la fusée, pas seulement une dalle grise.
  - S11 : `CoupeRoute`. La chenille écrase le goudron, qui se fend sur « goudron » / « écraserait ». Les lits de galets se posent sur « cailloux », la chenille repasse sur « encaissent ».
  - S12 :
    - Dézoom (whoosh) vers `GlobeElan` sur « océan », équateur sur « équateur », le globe tourne sur « tourne », flèche vers l'est et +460 M/S sur « élan ».
    - Sur « Félicitations » : retour au pas de tir complet au coucher. Tour, paratonnerres, déluge, vapeur dans la tranchée ; les pinces s'ouvrent, la fusée décolle dans la vapeur. Mondo 4 salue.
    - **Dernière image** : la fusée grande (au moins 35 % de la hauteur du cadre), la flamme et la vapeur dorées au coucher, aucun vide, Mondo d'au moins 150 px (en incrustation si besoin).
