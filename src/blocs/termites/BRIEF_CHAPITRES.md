# Brief commun des 4 chapitres de la vidéo 12 (à lire après CONTRAT.md)

Les briques sont livrées et vues sur planche. Leurs notices font foi pour l'API :
- `notices/termite.md` (Termite, FileTermites, Boulette, `reperesTermite`) et `notices/humain.md`, section « Ajouts de la vidéo 12 » (tenue `chercheurTerrain`, gestes `mesure`, `noteCarnet`, `ebahi`) ;
- `notices/paysage-termites.md` (Plaine, Butte, Caatinga, Poussiere, looks, `REPERES_PAYSAGE`, `CAMERAS_PAYSAGE`) ;
- `notices/soussol-termites.md` (CoupeSol, PlongeeSol, MacroSol, FeuilleMorte, `CHEMINS_MACRO`, `REPERES_SOUSSOL.cameras`) ;
- `notices/echelle-termites.md` (VueOrbite, ChampPyramides, FluxTerre, `REPERES_ECHELLE`) — **en retouche en ce moment** (passage globe → plaine de S02, fin de S09 vue de l'espace, rangées de S08) : l'API reste la même, des repères peuvent s'ajouter (ex. `REPERES_ECHELLE.altitudes.s09FinEspace`). Relis la notice avant ton rendu final ;
- `notices/habillage.md`, section « Vidéo 12 » : le calque global pose déjà TOUS les textes (compteurs, lignes de mesure, étiquettes, tampons). Les chapitres n'en posent AUCUN ; les lignes 2,5 M / 9 M (S03) et l'étiquette GB (S09) se repositionnent par les props `lignesButte` / `pointGB` du calque : si ton cadrage les décale, donne dans ton rapport les positions écran à passer (l'assemblage les branchera) ;
- `notices/mondo.md` (Mondo guide).

## Ce que j'ai vu sur les planches, à corriger dans les plans
- **Termite** : corps crème, tête brun-orangé, très lisible sur la terre rousse. Le visage se lit de face ou de 3/4 (azimut 0 à 40°) : de profil la tête est un pavé. Profondeur de champ forte en macro (`bokeh` 6 à 7 dans le Stage, valeur de la notice). Toujours ≥ 30 % de la largeur en macro.
- **Paysage** : très beau en plongée rasante (S02 fin) et au coucher (S13). Défauts : le plan large S01 de la brique a la moitié haute en ciel vide : baisse l'horizon (horizon vers y ≈ 450-550, buttes jusqu'en haut du cadre) ou plonge plus. En S03, la butte vue de face fait « mur » et le bas du cadre est vide : caméra à 3/4 un peu plus haute, `Caatinga` ou touffes au premier plan, le chercheur à ≥ 25 % de la largeur. En S11 vue de haut en plein jour, les buttes font « galettes » : caméra plus rasante (20-30°) et look plus doré, défrichage qui avance en travers du cadre.
- **Sous-sol** : la coupe S12 au crépuscule est la meilleure image : garde-la. En S05, le passage de la surface (t ≈ 0,34-0,64 de `PlongeeSol`) fait de gros pavés au ras de l'objectif : traverse-le en 6 à 10 images, ou coupe franchement au noir de la terre puis au réseau. En S06 large, le bas du cadre tient 40 % de strates : remonte ou rapproche. La galerie (S07) est très orange : cadre la file en diagonale, le jour en haut.
- **Échelle** : le flux de terre et le passage buttes → points sont bons. Le palier 20-400 km est plat : traverse-le vite (interpolation logarithmique de l'altitude). Ne pose AUCUN autre objet dans le Stage de `VueOrbite`.
- **Raccords** : `VueOrbite` a ses propres buttes ; coupe vers `Plaine` sous 200 m d'altitude (pas de fondu entre les deux mondes).
- **Le Stage** reçoit `frame={f}` (image globale), `look={lookPaysage(nom, u)}` en paysage avec les mêmes `look` / `ombresAccelerees` que Plaine et Butte, et `shadowSize` = `ombreTaille` de la caméra conseillée.

## Mondo
Moments : S02 (C1), S05 (C2), S08 (C3), S13 (C4) ; détails dans le contrat. Il ne masque jamais le sujet, reste hors de la bande des sous-titres (y ≈ 1180-1420) et hors du tiers central quand il y a un calque.

## Règles
- Budget très serré : va droit au but, deux itérations d'images au plus, rapport court.
- Rends ta séquence `Termites<Cn>Habille` à la fin, avec une planche `out/blocs/termites/<cn>/planche.png` (fps=2).
- Ne touche qu'à tes fichiers (`chapitres/Cn.tsx` + `chapitres/cn/*`). Un défaut dans une brique se contourne dans ton chapitre et se signale dans ton rapport.
- `CUES_Cn` : les repères sonores de ton chapitre, avec les identifiants de `src/blocs/termites/sons.json` (lis-le).
