# Terre en coupe, globe aux tunnels, accessoires (vidéo 6) — `src/blocs/tunnel/objets/index`

Tout est fonction pure de `f`. Maillages de la coupe construits une fois (4 couches, 4 blocs par unité). Banc d'essai : `TunnelTestTerre` (`src/blocs/tunnel/tests/TestTerre.tsx`), planche `out/blocs/tunnel/terre/planche.png`, images fixes groupées : `node out/blocs/tunnel/terre/stills.mjs <dossier> <image> [image…]`.

## TerreCoupe
`<TerreCoupe f trace=1 t? pulse=0.6 forage=0 echellePoint=1 halo=true position echelle />`
- Sphère de rayon 10 centrée sur `position`, moitié z < 0 conservée, tranche dans le plan z = 0 face à +Z. Cotes : `COUPE = { rayon: 10, croute: 9.5, manteau: 5, noyau: 2, largeurTunnel: 0.5, angleForage: 18 }`.
- `trace` 0…1 : le conduit (sombre, bordé de clair, tête lumineuse) descend de (0, 10) à (0, −10). `t` 0…1 : petit bonhomme orange de 0,8 de haut à `pointVoyageur(t)` = `[0, 10 − 20 t, 0.3]` (absent = pas de point ; `echellePoint` 1,8 conseillé en vue entière). `pulse` 0…1 : battement de la graine et de son halo. `forage` 0…1 : la tour surgit (0 → 0,4) puis le trou descend d'une égratignure, à 18° du haut vers +X.
- Manteau, noyau et graine sont des matières NON éclairées (elles rayonnent, insensibles au look) ; seule la croûte prend le soleil.
- `REPERES_COUPE` : `haut`, `bas`, `centre`, `forage` (pied de la tour), `tourForage` (sommet, pour « RECORD : 12 KM »), `soleil` et `thermometre` (places conseillées en S04, devant la tranche).
- `CAM_COUPE.entiere` (coupe à 85 % de la largeur, centrée vers y ≈ 780 px), `.forage` (S03), `.centre` (S04) : à fondre avec `mixCam`. `LOOK_COUPE` (espace, soleil de face à droite, `etoiles: 1`).

```tsx
<Stage width={W} height={H} cam={CAM_COUPE.entiere} look={LOOK_COUPE} shadowSize={14} frame={f}>
  <CielEtoile cam={cam} axe={[0, 0, -1]} ouverture={34} n={5200} />
  <TerreCoupe f={f} trace={u} t={t} echellePoint={1.8} />
  <PetitSoleil f={f} position={REPERES_COUPE.soleil} echelle={1.3} apparition={a} />
  <Thermometre f={f} u={v} position={REPERES_COUPE.thermometre} echelle={1.6} />
</Stage>
```

## MedaillonCoupe (calque 2D, hors Stage)
`<MedaillonCoupe f t? trace=1 taille=260 x? y? apparition=1 />` : disque en gros pixels cerclé de clair, tunnel, point orange à `t`. `x`, `y` = coin haut-gauche en pixels (absents : dans le flux).

## PetitSoleil, Thermometre, Chronometre (dans le Stage)
- `<PetitSoleil f position echelle=1 apparition=1 />` : cœur de 1,5, rayons jusqu'à 1,6, halo.
- `<Thermometre f u position echelle=1 />` : `position` = le pied, 3,3 de haut. `u` : le rouge monte (0 → 0,7), tremble et gonfle (0,55 → 0,8), éclate à `SEUIL_ECLAT` = 0,8, éclats jusqu'à 1 (il reste le bas cassé).
- `<Chronometre f temps claque=0 minutes=42 position echelle=1 apparition=1 />` : boîtier violet de 4,4 × 5,3, chiffres en cubes. `temps` 0…1 : l'affichage court de 00:00 à 42:00 (linéaire). `claque` 0…1 : bouton enfoncé, rebond, éclats, chiffres verts figés sur « 42:00 ». Caméra d'essai : `{ pos: [0, 0.5, 32], target: [0, -1.6, 0], fov: 18.5 }`.

## GlobeTunnels (globe de `geo/`, rayon 60, non modifié)
`<GlobeTunnels f tunnels rotation=ROTATION_TUNNELS position echelle nuages=0 atmosphere soleilDir epaisseur=2 />`
- `TunnelGlobe = { de: Lieu; a?: Lieu; trace?: number; point?: number; depasse?: number; couleur?: string; epaisseur?: number }`, `Lieu` = clé de `LIEUX_TUNNELS` (paris, tokyo, leCap, pekin, moscou, singapour, delhi, sydney, newYork, rio) ou `[lat, lon]`. `a` absent = antipode. `trace` 0…1 : la barre se dessine ; `point` 0…1 : cube orange qui glisse (linéaire ; `glisse(u)` donne le mouvement réel, lent aux bouts) ; `depasse` : longueur qui sort du globe.
- Les barres et les points sont dessinés par-dessus le globe (on les voit à travers) ; margelle carrée à chaque bout.
- S01 : `tunnels={[{ ...TRAIT_S01, trace }]}` avec `rotation={ROTATION_TRAIT}` et `camGlobeTunnels({ lat: -22, recul: 1.4 })` (trait presque vertical). S11 : `TUNNELS_S11` (Paris → Tokyo en premier, puis 3 autres) avec les défauts.
- Repères : `pointLieuGlobe(lieu, { rotation?, position?, echelle?, altitude? = 9 })` et `pointTunnelGlobe(tunnel, u, o)` → point du monde pour `project(cam, p, W, H)`. Passer la même `rotation` qu'au composant.
- `camGlobeTunnels({ position?, echelle?, recul? = 1.3, lat? = 27, monte? = 20 })`, `LOOK_GLOBE_TUNNELS`, `shadowSize={120}`.

## CielEtoile, Halo
- `<CielEtoile cam axe? n=2600 ouverture=24 taille=1 />` : étoiles denses dans un cône autour de la visée (les étoiles de `geo/` sont trop rares à 18° de champ). Caméra qui tourne ou zoome : passer un `axe` fixe et une `ouverture` plus large.
- `<Halo at taille couleur opacite anneau? profondeur? fond? />` : lutin additif ; `fond` = derrière tous les objets.

## Limites
- La coupe est une demi-sphère : de face on ne voit l'extérieur (océans, continents) que comme un croissant à droite ; ne pas tourner la caméra de plus de 35° (la tranche s'écrase) ni passer derrière (cœur creux).
- Le bonhomme se détache mal sur la graine blanche au passage du centre (liseré sombre et cadre seulement).
- La croûte fait 2 blocs d'épaisseur ; le forage (0,44 de profondeur) est très exagéré par rapport aux 12 km réels.
- Tunnels du globe : pas de vraie percée du maillage, les barres passent devant tout (y compris un objet placé devant le globe).
- Chronomètre : 5 caractères seulement (`MM:SS`), pas d'aiguille.
- Contrôle fait sur images fixes (pas de séquence vidéo rendue).
