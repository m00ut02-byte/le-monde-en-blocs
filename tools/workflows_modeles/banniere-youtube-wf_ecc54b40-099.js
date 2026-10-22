export const meta = {
  name: 'banniere-youtube',
  description: 'Bannière YouTube de la chaîne « Le Monde en Blocs » : conception, critique (zones visibles par appareil, attrait), retouche',
  phases: [
    { title: 'Conception', detail: 'bannière 2560×1440 + aperçus par appareil' },
    { title: 'Critique', detail: 'zones de sécurité et lisibilité ; attrait et marque' },
    { title: 'Retouche', detail: 'version finale exportée sous 6 Mo' },
  ],
}

const BASE = `Projet : C:/Users/Shadow/Documents/Projet video animation (Windows 11, Git Bash ; Node 24, Remotion 4.0.534, three 0.186, Python 3.12 avec Pillow, FFmpeg 8.1, GPU RTX A4500).
Contexte : chaîne YouTube « LE MONDE EN BLOCS » : shorts explicatifs quotidiens en style blocs façon Minecraft (textures maison), plusieurs séries (animaux, « Et si… », géopolitique, grands chantiers, catastrophes). Mascotte validée : « Mondo », petite planète en blocs à grand visage + lune carrée. Code de la marque : src/blocs/marque/c/ (Mascotte.tsx, Logotype.tsx, lettres.tsx, palette.ts, Studio.tsx… — importe depuis ce dossier, PAS depuis src/blocs/marque/index.ts qui est en cours d'écriture par un autre agent). Regarde out/blocs/marque/c/planche.png et logo.png, et pour l'univers des vidéos : out/blocs/barrage/barrage_long_v3_planche.png et quelques images de out/blocs/barrage/cles_v3/. Kit 3D et rendu : src/blocs/castor/CONTRAT.md (rendu avec --gl=angle obligatoire).
D'AUTRES AGENTS rendent une vidéo en ce moment sur la même machine : ne touche qu'à tes fichiers (src/blocs/marque/banniere/*, out/blocs/marque/banniere/*, public/blocs/marque/banniere/*), ne modifie ni src/Root.tsx (la composition MarqueBanniere, 2560×1440, exportée par src/blocs/marque/banniere/Banniere.tsx, est déjà déclarée : remplace le fichier provisoire en gardant cet export), ni le kit, ni la marque. N'installe rien, ne télécharge rien. Rends avec --concurrency=1.
CAHIER DES CHARGES YOUTUBE : image de 2560×1440 px, moins de 6 Mo. Selon l'appareil, YouTube n'en montre qu'une partie, toujours centrée : télévision = toute l'image (2560×1440) ; ordinateur = bande centrale 2560×423 ; tablette = 1855×423 ; téléphone = 1546×423. Donc TOUT ce qui doit être lu (logotype, mascotte, slogan) tient dans la zone centrale de 1546×423 px (x de 507 à 2053, y de 508 à 931), avec une marge intérieure ; le reste est du décor qui peut être coupé sans dommage, mais qui doit être beau sur une télé.
Goûts de l'utilisateur : rendu « film » (lumière soignée, profondeur), pas « jeu mobile » ; mascotte simple à grand visage lisible ; typographie pixel lisible lettre par lettre (attention aux C/O/G/E).`

const LIVRABLES = `Livrables : src/blocs/marque/banniere/Banniere.tsx (composition MarqueBanniere) ; out/blocs/marque/banniere/banniere_youtube.png ET banniere_youtube.jpg (2560×1440 ; le fichier à téléverser doit peser moins de 6 Mo : vérifie la taille, baisse la qualité JPEG si besoin) ; out/blocs/marque/banniere/apercu_appareils.png : une planche qui montre le recadrage télévision, ordinateur (2560×423), tablette (1855×423) et téléphone (1546×423), avec la zone de sécurité tracée, pour contrôle.`

const CONCEPTION = `${BASE}

Tu es directeur artistique. Conçois la bannière de la chaîne.
Idée directrice : un panorama en blocs (un vrai monde en blocs rendu avec le kit, à l'heure dorée ou au lever du jour — « À demain ! » est la signature de la chaîne) qui évoque la variété des sujets sans surcharger (par ex. au loin : une forêt, de l'eau, une montagne, un volcan, une ville ou une pyramide en blocs…), et au centre, dans la zone de sécurité : Mondo, le logotype « LE MONDE EN BLOCS » et un slogan court. Slogan par défaut : « CHAQUE JOUR, UN FAIT ÉTONNANT » (tu peux proposer mieux, 30 caractères max, exact : une vidéo par jour). Le décor derrière la zone centrale doit rester calme pour que le texte se lise ; Mondo doit garder ses couleurs de marque (bleu planète, jaune soleil).
${LIVRABLES}
Méthode : esquisse 2 compositions (place de Mondo, du logotype, du slogan), rends, REGARDE (outil Read) y compris le recadrage téléphone réduit à 400 px de large, garde la meilleure, pousse-la. Au moins 3 itérations sur rendu.
Rapport final : l'idée, le slogan retenu, les fichiers, le poids du fichier à téléverser, ce qui reste faible.`

const CRIT_SCHEMA = {
  type: 'object',
  properties: {
    note_sur_10: { type: 'number' },
    verdict: { type: 'string' },
    corrections: { type: 'array', items: { type: 'object', properties: { titre: { type: 'string' }, detail: { type: 'string' }, impact: { type: 'integer', minimum: 1, maximum: 5 } }, required: ['titre', 'detail', 'impact'] } },
  },
  required: ['note_sur_10', 'verdict', 'corrections'],
}
const LENSES = [
  { key: 'zones', lens: `ZONES ET LISIBILITÉ : fais toi-même les 4 recadrages (Pillow ou ffmpeg) à partir de banniere_youtube.png et vérifie au pixel que le logotype, Mondo et le slogan sont ENTIERS et avec de la marge dans la zone téléphone 1546×423 (x 507-2053, y 508-931) ; que rien d'important n'est coupé sur ordinateur et tablette ; que le texte se lit quand le recadrage téléphone est réduit à 400 px de large ; que le fichier à téléverser pèse moins de 6 Mo et fait bien 2560×1440 ; contraste du texte sur le décor (mesure-le).` },
  { key: 'attrait', lens: `ATTRAIT ET MARQUE : au premier coup d'œil, comprend-on « des faits étonnants, chaque jour, dans un monde en blocs » ? est-ce beau sur une télévision (image entière) ET fort dans la petite bande d'un téléphone ? rendu « film » ou « jeu mobile » ? cohérent avec le logo et les vidéos ? Mondo est-il le héros ? le slogan est-il juste et bien écrit ? rien qui évoque trop directement Minecraft ou une marque existante ?` },
]
const CRITIQUE = (l, rapport) => `${BASE}

Tu es un critique exigeant. Rapport du designer :
${rapport}

Ton regard : ${l.lens}
Regarde out/blocs/marque/banniere/banniere_youtube.png et apercu_appareils.png (outil Read) ; fais tes propres essais dans out/blocs/marque/banniere/revue/. Ne modifie aucun fichier du projet. Note sur 10, verdict franc, 3 à 6 corrections concrètes (positions en pixels, tailles, couleurs) classées par impact.`

const RETOUCHE = (rapport, crits) => `${BASE}

Tu es le designer de la bannière ; applique les critiques et livre la version finale.
Ton rapport précédent :
${rapport}
Critiques :
${crits}

${LIVRABLES}
Applique les corrections à fort impact, re-rends, refais l'aperçu par appareil, REGARDE chaque recadrage (et le recadrage téléphone réduit à 400 px), vérifie dimensions et poids du fichier. Rapport final (lisible par l'utilisateur, 6 lignes max) : l'idée, le slogan, ce qui a été corrigé, le fichier à téléverser et son poids, les limites.`

phase('Conception')
const rapport = await agent(CONCEPTION, { label: 'conception bannière', phase: 'Conception', effort: 'high' })
phase('Critique')
const crits = (await parallel(LENSES.map((l) => () => agent(CRITIQUE(l, rapport || '(indisponible)'), { label: `critique:${l.key}`, phase: 'Critique', schema: CRIT_SCHEMA, effort: 'high' }).then((c) => (c ? { regard: l.key, ...c } : null))))).filter(Boolean)
const critText = crits.map((c) => `## ${c.regard} — ${c.note_sur_10}/10\n${c.verdict}\n${c.corrections.map((x) => `- [impact ${x.impact}] ${x.titre} : ${x.detail}`).join('\n')}`).join('\n\n')
phase('Retouche')
const final = await agent(RETOUCHE(rapport || '', critText), { label: 'retouche bannière', phase: 'Retouche', effort: 'high' })
return { notes: crits.map((c) => ({ regard: c.regard, note: c.note_sur_10 })), final }
