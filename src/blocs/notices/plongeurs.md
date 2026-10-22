# Notice « plongeurs » (vidéo 9, le poisson-globe) : tenue de plongée, gestes de nage et accessoires

Extension de l'humain, sans rien renommer (vidéos 1 à 8 inchangées). Lignes ajoutées ailleurs : `ouvrier.ts` (`ActionPlongeur`, options `lampe`, `balaye`), `textures.ts` (`TenuePlongee`, palette, cagoule autour du visage), `Humain.tsx` (habits, prop `palme` de la jambe, masque, bouteille, objets tenus, prop `equipe`, exports).

## Fichiers
- Importer depuis `src/blocs/persos/Humain.tsx` (`Humain`, constantes ci-dessous, `Lampe`, `AppareilPhoto`, `Rateau`, `Bulles`) ; la soucoupe et les objets seuls : `src/blocs/poissonglobe/objets` (index).
- `persos/humain/plongeur.ts` (8 gestes), `plongeurTextures.ts` (combinaison, cagoule), `plongeurTenue.tsx` (masque, détendeur, bouteille, palmes, objets, `Bulles`, `ObjetsPlongee`) ; `poissonglobe/objets/Accessoires.tsx` (`Soucoupe`, réexports).
- Banc d'essai : `src/blocs/poissonglobe/tests/TestPlongeurs.tsx` (`PoissonGlobeTestPlongeurs`, 11 essais de 27 images ; un seul : props `{"essai":"nage"}` : tenues, nage, nageLampe, descend, eclaire, gratte, rateau, embusque, photo, decourage, soucoupe). Planche : `out/blocs/poissonglobe/plongeurs/planche.png` ; script `node out/blocs/poissonglobe/plongeurs/stills.mjs <dossier> essai:image …`.

## Échelle
Le Humain mesure 1,9 (1 unité = 1 m) : dans le monde de la vidéo 9 (1 unité = 10 cm), le poser dans `<group position={…} scale={10}>`. Toutes les cotes ci-dessous sont en unités du Humain (×10 dans le monde), sauf la `Soucoupe`.

## Tenues (`tenue=…`)
| tenue | allure |
|---|---|
| `'plongeur'` | combinaison néoprène sombre, gilet gris à sangles, ceinture de plombs, gants noirs, cagoule ; `variante` '0' = bandes, masque et palmes turquoise, bouteille jaune ; '1' = jaune, bouteille argent, peau plus claire (sinon tirée de `graine`) |
| `'photographe'` | bandes orange, peau mate ; quand il ne tient pas l'appareil, il le porte sur la poitrine |
Masque à vitre claire (yeux et sourcils pixel lisibles), détendeur au coin de la bouche (la bouche reste visible), bouteille dans le dos, palmes (elles fléchissent en nageant). `equipe={false}` : sans masque, bouteille ni palmes.

## Gestes (`action=…`, images LOCALES)
| action | pivot `at` | ce qu'il fait | clés et options |
|---|---|---|---|
| `nage` | centre du corps | à plat (82°), palmes en ciseaux (`PALMAGE.nage` 22 images), bras le long du corps, tête relevée ; AVANCE de `NAGE_VITESSE` 0,028/image le long de +Z | `lampe` : lampe tenue devant, légèrement vers le bas |
| `descend` | centre | tête en bas à 45°, palmage lent ; c'est le chapitre qui déplace `at` vers le bas (ex. 0,012/image) | `lampe` : faisceau vers le sable (−62°) |
| `eclaire` | centre | en suspension presque à plat, bras tendu, la lampe balaie le sable (lampe par défaut) | `balaye` (défaut 28°), `cote` (main, défaut −1 = droite) |
| `gratteMasque` | centre | incliné (62°), une main gratte la cagoule au-dessus du masque, perplexe, moue ; puis tête vers la caméra | `GRATTE_MASQUE_CLES {leve 6, gratte 14, camera 40, fin 72}`, `tourne` (défaut 25), `cote` |
| `photographie` | centre | à plat, l'appareil devant le masque à deux mains ; flash, recul, émerveillé, bouffée de bulles | `PHOTO_CLES.flash` (30) |
| `embusque` | le sable sous son nombril | à plat ventre, l'appareil au ras du sable, les yeux qui filent ; à `leve` il relève le buste et vise ; flash ; sable soulevé par les palmes | `PHOTO_CLES {leve 16, flash 30}` ; rocher à poser 0,6 à 1 devant `at` (hauteur ≤ 0,45 pour que le masque dépasse) |
| `rateau` | pieds (sable) | ratisse vite (gerbes de sable) ; à `fige` il se fige, râteau droit à son côté, l'autre main dans le dos, regard en coin, sifflote des bulles | `RATEAU_CLES.fige` (22), `cote` (main du râteau) |
| `decourage` | pieds | regarde au loin ; `bee` : bouche bée, petit recul ; `soupir` : gros soupir de bulles, épaules et tête qui tombent, « non » de la tête, penaud | `DECOURAGE_CLES {bee 10, soupir 40}` |
`eclatFlash(f, F)` = éclat du flash (0…1) pour caler un `CadrePhoto` de l'habillage. Repères (`repereHumain` / `p.reperes`) : `mainG`, `mainD`, `detendeur`, et selon le geste `lampe`, `appareil`, `rateau`. Les gestes dessinent eux-mêmes lampe, appareil, râteau et bulles (dans le repère qui avance). Les bulles sortent sur le côté de la tête (`BULLES_LOCAL`), par grappes (toutes les ~60 images) ; elles restent derrière un nageur qui avance.

## Objets
- `<Lampe allume portee ouverture couleur lumiere intensite />` : origine = poignée, faisceau visible le long de +Z (deux cônes additifs qui s'estompent, `portee` 3,5, `ouverture` 13°) et projecteur (`lumiere`, `intensite` 8) qui fait une flaque sur le sable.
- `<AppareilPhoto flash lumiere />` : caisson, hublot, écran au dos, deux torches de flash sur bras ; `flash` 0…1 (torches éblouissantes + lumière ponctuelle). Origine = centre du caisson, objectif vers +Z.
- `<Rateau longueur />` (`RATEAU_LONG` 1,5) : origine = tête du râteau (au sable), manche le long de +Y ; vert vif, manche bois.
- `<Bulles f de periode continu bouffees montee taille vie derive source graine />` : cubes clairs qui montent en zigzag et grossissent ; `bouffees: [{ f, n }]` ; `source(e)` = position de la source à l'image e (objet qui file). Unités libres (dans le monde : `taille` ≈ 0,3, `montee` ≈ 0,1).
- `<Soucoupe f at yaw taille hublot trajet bulles lumiere />` (unités du MONDE, `SOUCOUPE_DIAMETRE` 4 = 40 cm) : coque octogonale en métal gris foncé à bandes sombres, bord clair net, dôme cyan avec un petit pilote vert, anneau de 12 feux saturés qui clignotent en tournant, lumière propre (lisible dans la brume) et lueur sous le ventre ; essai `{"essai":"soucoupe2"}` (taille 2) ; `trajet {de, a, debut, duree}` : elle hésite puis file en trombe (`posSoucoupe(f, trajet)`), penchée dans le sens de la course, traînée de bulles.

## Exemple (S01 : deux plongeurs qui descendent, lampes allumées)
```tsx
<group position={[-6, 40 - l * 0.12, 0]} scale={10}>
  <Humain f={l} action="descend" lampe tenue="plongeur" variante="0" yaw={20} graine="p1" />
</group>
<group position={[8, 44 - l * 0.12, -6]} scale={10}>
  <Humain f={l} retard={9} action="descend" lampe tenue="plongeur" variante="1" yaw={-15} graine="p2" />
</group>
```

## Limites connues
- Vérifié sur images fixes (2 passes + correctifs), pas en mouvement continu. Cadrer de 3/4 : de profil, un nageur palmes comprises fait 2,6 m (26 unités) et déborde vite d'un cadre vertical.
- `gratteMasque` : la main qui gratte se lit mal quand elle est du côté opposé à la caméra ; mettre `cote` du côté caméra.
- Le flash éclaire fort le sable proche en `embusque` (lumière ponctuelle) : baisser via `lumiere={false}` sur un AppareilPhoto seul si besoin (les gestes l'allument toujours).
- Les bulles sont dessinées pour toute tenue jouant ces gestes ; masque, bouteille et palmes seulement avec `plongeur` / `photographe`.
- Bug corrigé à retenir : un `pow()` sur une coordonnée qui peut être très légèrement négative donne NaN sous ANGLE, et le bloom étale ce NaN en grand rectangle noir : toujours `clamp` avant `pow` dans un shader.
