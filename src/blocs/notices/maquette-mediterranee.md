# Maquette de la Méditerranée (vidéo 13)

Fichiers : `src/blocs/gibraltar/decors/Maquette.tsx` + `decors/maquette/` (`geo.ts` côtes, profondeurs, reliefs ; `materiaux.ts` shaders ; `looks.ts` ; `reperes.ts`). Import : `src/blocs/gibraltar/decors/index`. Banc d'essai : `GibraltarTestMaquette` (`gibraltar/tests/TestMaquette.tsx`), images `out/blocs/gibraltar/maquette/` (`stills.mjs`, `planche.png`).

Échelle MAQUETTE : 1 u = 10 km, verticale ×20 (1 u = 500 m), mer actuelle à y = 0, Gibraltar à x = 0, Levant vers x = 365. **+Z = SUD (convention du kit)** : avec « z vers le nord » du contrat, la carte sortait en miroir. Afrique vers z ≈ +20 à +90, Marseille z = −61,5. Projection : `x = (lon + 5,6) × 8,8`, `z = (37,8 − lat) × 11,1` (`pointMaquette(lon, lat, y)`). Socle (dessus des colonnes) à y = −16. Rien n'est remaillé à l'image.

## API
```tsx
<Stage look={LOOK_MAQUETTE_SOLEIL} cam={mixCam(CAMERAS_MAQUETTE.S05.debut, CAMERAS_MAQUETTE.S05.fin, u)} shadowSize={CAMERAS_MAQUETTE.S05.ombreTaille} frame={f}>
  <MaquetteMediterranee f={f} vide={0.8 * u} mur={1} />
</Stage>
```
`MaquetteMediterranee` : `f` (image globale de préférence), `vide` 0…1 (niveau = `niveauMer(vide)` = −7,1 × vide ; à 0,8 le bassin ouest est à sec, à 1 il reste 3 lacs salés : Tyrrhénienne, Ionienne, Levantin), `sel` 0…1 (croûte blanche sur le fond découvert, le plus profond d'abord), `vapeur` 0…1 (≤ 520 cubes blancs qui montent des cases encore en eau), `fleuves` 0…1 (Rhône et Nil à 2 branches avancent de la source à la mer, pulsations), `coupe` 0…1 (tout ce qui est au sud de `z = coupeZ(x)` s'efface ; ligne bassin ouest → seuil de Sicile → mer Ionienne → Levantin ; parois d'eau bleues sur la tranche des lacs), `look` 'soleil' | 'chaleur' | 'ancien' (teinte du relief seulement), `ancien` 0…1 (virage progressif, prioritaire), `villes` (20 villes en petits cubes + Vieux-Port de Marseille : quais, forts, Notre-Dame-de-la-Garde, la Major, 15 bateaux qui s'échouent quand l'eau passe sous −0,25 ; cachées si ancien ≥ 0,5), `mur` 0…1 (12 blocs gris tombent un à un avec rebond dans le goulet, x = 0, z 19…21), `sol` (sol du musée, défaut true).
- Au remplissage (`mur` < 0,5 et eau sous −0,15), une chute d'écume en cubes et une rampe d'eau dévalent du goulet vers l'est.
- L'Atlantique (x < 0) reste toujours à y = 0.
- Looks du Stage : `LOOK_MAQUETTE_SOLEIL` (soleil sud-sud-est 26°), `LOOK_MAQUETTE_CHALEUR` (soleil haut, blanc, bloom 0,5, lacs laiteux), `LOOK_MAQUETTE_ANCIEN` (soleil bas à l'ouest, ciel orangé) ; `LOOKS_MAQUETTE`. Virage S07 : `mixLook(CHALEUR, ANCIEN, a)` + prop `ancien={a}`.
- `REPERES_MAQUETTE` : `gibraltar` [0, 0, 20], `marseille` [96, 0, −61,5], `marseilleQuai` { at [97,14, 0,27, −61,5], regard [−1, 0, 0,35] } (quai du fond, Mondo regarde la mer), `corse`, `sardaigne`, `sicile`, `crete`, `baleares`, `chypre` (sur le relief), `nil`, `rhone` (embouchures), `plusProfond`, `centre`, `taille`, `cameras`.
- `CAMERAS_MAQUETTE` : `S02`, `S03`, `S05`, `S06`, `S07`, `S12`, chacune `{ debut, fin, ombreTaille }` (fov vertical 9:16).
- Outils : `niveauMer(vide)`, `hauteurEn(x, z)` (dessus de colonne), `coupeZ(x)`, `pointMaquette(lon, lat, y)`.

## Limites connues
- Côtes tracées à la main en colonnes de 10 km : mer Noire fermée en terre (voulu : un seul goulet), golfe de Corinthe et détroit de Messine bouchés, Eubée soudée.
- Plans larges (S02 fin, S03, S12 fin) vus de haut depuis l’ouest-sud-ouest : Gibraltar en bas, Europe à gauche, Afrique en bande à droite (le format vertical ne permet pas l’Afrique en bas avec toute la mer lisible). Sol du musée en dégradé sombre et chaud. S12 : la chute du goulet n’a pas été regardée de près.
- Le Sahara montre de longues lignes de terrasses (paliers de 0,25) en plan large.
- Un seul `MaquetteMediterranee` par image (uniforms partagés). Parois d'eau de la coupe : en marches, pas de paroi entre deux marches.
- Le Look du Stage ne suit pas `look` : le chapitre passe les deux.
