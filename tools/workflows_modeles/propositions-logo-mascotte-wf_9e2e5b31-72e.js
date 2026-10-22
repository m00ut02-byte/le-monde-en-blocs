export const meta = {
  name: 'propositions-logo-mascotte',
  description: '4 propositions de logo-mascotte en style blocs pour la chaîne : conception, critique par 2 regards, retouche, planche finale',
  phases: [
    { title: 'Conception', detail: '4 designers, une piste chacun' },
    { title: 'Critique', detail: '2 regards par piste : lisibilité en petit, personnalité de marque' },
    { title: 'Retouche', detail: 'chaque designer applique la critique et livre sa planche finale' },
  ],
}

const BASE = `Projet : C:/Users/Shadow/Documents/Projet video animation (Windows 11, Git Bash ; Node 24, Remotion 4.0.534, three 0.186, @react-three/fiber 9, Python 3.12 avec Pillow/numpy, FFmpeg 8.1, GPU RTX A4500).
Contexte : l'utilisateur lance une chaîne de shorts explicatifs en STYLE BLOCS façon Minecraft (textures maison), une vidéo par jour, plusieurs séries (animaux, « Et si… », géopolitique/histoire, grands chantiers, catastrophes). La première vidéo (le plus grand barrage de castors) est faite : regarde out/blocs/barrage/barrage_long_v3_planche.png et quelques images de out/blocs/barrage/cles_v3/ pour t'imprégner du style, de la lumière et de l'habillage (pastille « ANIMAUX », typographie pixel). Lis src/blocs/castor/CONTRAT.md (le kit 3D src/blocs/kit/ : Stage, rig Box/Joint, pixelTexture, looks ; comment rendre une image avec --gl=angle) et regarde comment les personnages existants sont faits (src/blocs/castor/Castor.tsx + perso/, src/blocs/persos/). Les polices pixel et la correction de lisibilité du « C » sont dans src/blocs/barrage/habillage/ui.tsx (POLICES).
Il manque l'identité de la chaîne : un NOM, un LOGO qui est aussi une MASCOTTE (le même dessin sert de logo, de photo de profil, de filigrane anti-repost dans un coin des vidéos, et plus tard de narrateur animé à l'écran), et une fin de vidéo de 1 s : la voix dit « À demain ! » et un bouton en blocs « ABONNE-TOI » est claqué.
Goûts de l'utilisateur (non négociables) : mascotte SIMPLE = une forme simple + un grand visage en pixels lisible ; jamais de personnage figé (il devra pouvoir s'écraser/s'étirer, cligner, regarder) ; rendu « film » (lumière soignée) et pas « jeu mobile » ; rien qui copie Minecraft ou une marque existante (pas de Creeper, pas de Steve, pas de logo connu).
Règles : 3D en blocs avec le kit (même rendu que les vidéos) ; tout est fonction pure de l'image ; n'installe rien, ne télécharge rien ; ne modifie ni le kit ni src/Root.tsx ni les fichiers des autres pistes. Rendu d'une image : npx remotion still src/index.ts <Composition> <sortie.png> --frame=<n> --gl=angle --log=error. Code, commentaires et rapport en français.`

const PISTES = [
  { x: 'A', nom: 'Cube Curieux', idee: `Nom imposé : « Cube Curieux ». La mascotte est un cube (ou presque) avec un grand visage en pixels : grands yeux curieux, un sourcil levé, éventuellement un tout petit accessoire qui dit « curiosité » sans alourdir (ne recopie pas un point d'interrogation de jeu vidéo connu). Trouve la matière et la couleur qui le rendent unique et chaleureux.` },
  { x: 'B', nom: 'Bloc-Notes', idee: `Nom imposé : « Bloc-Notes » (jeu de mots : les blocs + les notes/les faits qu'on retient). La mascotte incarne ce jeu de mots en restant une forme simple à grand visage : par exemple un bloc dont le dessus est une page de carnet, ou un bloc-carnet à spirale avec un crayon en blocs derrière l'oreille. Elle doit rester lisible et attachante, pas un objet de bureau froid.` },
  { x: 'C', nom: 'Le Monde en Blocs', idee: `Nom imposé : « Le Monde en Blocs ». La mascotte est une petite planète en blocs (tu peux t'inspirer du globe voxel de src/blocs/geo/ sans le réutiliser tel quel : ici il faut une forme TRÈS simple, quelques dizaines de blocs, continents stylisés) avec un grand visage en pixels, ou un cube-monde (une face = terre, une face = mer). Elle doit rester lisible à 40 px.` },
  { x: 'D', nom: '(à toi de proposer)', idee: `Carte blanche : propose TON meilleur nom de chaîne (français, court, mémorisable, qui marche pour toutes les séries, facile à dire à l'oral et à écrire en identifiant @) et la mascotte-logo qui va avec. Vise l'idée que les trois autres pistes (un cube curieux, un bloc-notes, une planète en blocs) ne couvrent pas, et la plus forte en personnalité.` },
]

const LIVRABLES = (p) => `Livrables de ta piste ${p.x} (fichiers à toi : src/blocs/marque/${p.x.toLowerCase()}/* ; compositions déjà déclarées : Marque${p.x}Logo en 1080×1080 et Marque${p.x}Planche en 1600×2000, toutes deux exportées par src/blocs/marque/${p.x.toLowerCase()}/Planche.tsx — remplace le fichier provisoire en gardant ces deux exports) :
1) La mascotte : un composant réutilisable (rig de pavés du kit, textures pixel maison) avec au moins 4 expressions (neutre, curieux, clin d'œil, surpris) et un petit mouvement de vie (respiration, clignement, regard) : elle servira de narrateur plus tard.
2) Marque${p.x}Logo : le logo carré (mascotte + éventuellement le nom), fond de marque, cadré pour survivre à un recadrage ROND de photo de profil.
3) Marque${p.x}Planche : une planche de présentation qui montre : le logo en grand ; la photo de profil ronde en 3 tailles (320, 96 et 40 px, pour juger la lisibilité en tout petit) ; le nom de la chaîne en typographie pixel (logotype horizontal) ; les 4 expressions ; le filigrane (version simplifiée, petite) posé dans un coin d'une image de la vidéo (utilise par exemple out/blocs/barrage/cles_v3/0570_S07_dents.png copiée dans public/blocs/marque/) ; et une maquette de l'image de fin : la mascotte (ou sa main/son coin) qui claque un gros bouton en blocs « ABONNE-TOI » avec le texte « À demain ! ».
4) Les images : out/blocs/marque/${p.x.toLowerCase()}/logo.png (1080×1080), avatar.png (le logo recadré en rond, 400×400, fond transparent hors du disque — Pillow ou ffmpeg), planche.png (1600×2000).
Palette : 1 couleur de marque forte + 1 accent + neutres ; elle doit ressortir sur un fil TikTok/Shorts clair comme sombre et rester cohérente avec la lumière dorée des vidéos.`

const CONCEPTION = (p) => `${BASE}

Tu es directeur artistique et character designer. Piste ${p.x} — nom de chaîne : ${p.nom}.
${p.idee}

${LIVRABLES(p)}

Méthode : explore 2 ou 3 variantes rapides de la mascotte (silhouette, couleur, visage), rends-les, REGARDE-les (outil Read) y compris en tout petit, garde la meilleure et pousse-la. Au moins 3 itérations sur rendu. Critère n° 1 : on la reconnaît et on lit son expression à 40 px. Critère n° 2 : elle a une personnalité qu'on a envie de retrouver chaque jour.
Rapport final : le nom, l'idée en 2 phrases, la palette (codes hex), les fichiers et les images produits, ce qui te semble encore faible.`

const CRIT_SCHEMA = {
  type: 'object',
  properties: {
    note_sur_10: { type: 'number' },
    verdict: { type: 'string' },
    points_forts: { type: 'array', items: { type: 'string' } },
    corrections: { type: 'array', items: { type: 'object', properties: { titre: { type: 'string' }, detail: { type: 'string' }, impact: { type: 'integer', minimum: 1, maximum: 5 } }, required: ['titre', 'detail', 'impact'] } },
  },
  required: ['note_sur_10', 'verdict', 'points_forts', 'corrections'],
}

const LENSES = [
  { key: 'lisibilite', lens: `LISIBILITÉ ET TECHNIQUE : reconnaît-on la mascotte et lit-on son expression à 40 px et à 96 px (réduis toi-même logo.png et avatar.png avec ffmpeg ou Pillow et regarde le résultat) ? le recadrage rond coupe-t-il quelque chose ? contraste sur fond clair ET sombre ? le filigrane est-il lisible sans gêner l'image ? le nom est-il lisible lettre par lettre (attention aux C/O/G/E en police pixel) ? le rendu fait-il « film » ou « jeu mobile » ?` },
  { key: 'marque', lens: `PERSONNALITÉ ET MARQUE : est-ce mémorable et attachant, a-t-on envie de retrouver ce personnage chaque jour ? est-ce distinct de Minecraft et des mascottes connues (aucune ressemblance gênante) ? le nom se dit-il et s'écrit-il facilement, marche-t-il pour toutes les séries (animaux, « Et si… », géopolitique, chantiers, catastrophes) ? la mascotte pourra-t-elle servir de narrateur animé (expressions, simplicité du rig) ? l'image de fin « À demain ! » + bouton « ABONNE-TOI » est-elle claire en moins d'une seconde ?` },
]

const CRITIQUE = (p, l, rapport) => `${BASE}

Tu es un critique au goût très exigeant (identités de chaînes à millions d'abonnés). Piste ${p.x} (nom : ${p.nom}). Rapport du designer :
${rapport}

Ton regard : ${l.lens}
Regarde out/blocs/marque/${p.x.toLowerCase()}/planche.png, logo.png et avatar.png (outil Read), fais tes propres réductions/essais d'image dans out/blocs/marque/${p.x.toLowerCase()}/revue/ si utile. Ne modifie aucun fichier du projet. Donne une note sur 10, un verdict franc, les points forts à garder, et 3 à 6 corrections concrètes (valeurs, couleurs, proportions) classées par impact.`

const RETOUCHE = (p, rapport, crits) => `${BASE}

Tu es le designer de la piste ${p.x} (nom : ${p.nom}). Ton premier jet a été critiqué ; applique les corrections et livre la version finale.
Ton rapport précédent :
${rapport}
Critiques :
${crits}

${LIVRABLES(p)}

Applique les corrections à fort impact (sans perdre les points forts relevés), re-rends logo.png, avatar.png et planche.png, REGARDE-les (y compris l'avatar réduit à 40 px) et corrige jusqu'à ce que ce soit propre. Écris aussi out/blocs/marque/${p.x.toLowerCase()}/fiche.json : { "piste": "${p.x}", "nom": "...", "idee": "...", "palette": ["#..."], "fichiers": { "logo": "...", "avatar": "...", "planche": "..." } }.
Rapport final (lisible par l'utilisateur, 6 lignes max) : le nom, l'idée, ce qui a été corrigé, les limites.`

const resultats = await pipeline(
  PISTES,
  (p) => agent(CONCEPTION(p), { label: `conception ${p.x} : ${p.nom}`, phase: 'Conception', effort: 'high' }),
  async (rapport, p) => {
    if (!rapport) return null
    const crits = (await parallel(LENSES.map((l) => () => agent(CRITIQUE(p, l, rapport), { label: `critique ${p.x}:${l.key}`, phase: 'Critique', schema: CRIT_SCHEMA, effort: 'high' }).then((c) => (c ? { regard: l.key, ...c } : null))))).filter(Boolean)
    return { rapport, crits }
  },
  async (r, p) => {
    if (!r) return null
    const critText = r.crits.map((c) => `## ${c.regard} — ${c.note_sur_10}/10\n${c.verdict}\nÀ garder : ${c.points_forts.join(' ; ')}\n${c.corrections.map((x) => `- [impact ${x.impact}] ${x.titre} : ${x.detail}`).join('\n')}`).join('\n\n')
    const final = await agent(RETOUCHE(p, r.rapport, critText), { label: `retouche ${p.x}`, phase: 'Retouche', effort: 'high' })
    return { piste: p.x, nom: p.nom, notes_premier_jet: r.crits.map((c) => ({ regard: c.regard, note: c.note_sur_10, verdict: c.verdict })), final }
  },
)
return { pistes: resultats.filter(Boolean) }
