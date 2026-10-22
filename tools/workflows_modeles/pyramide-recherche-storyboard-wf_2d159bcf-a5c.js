export const meta = {
  name: 'pyramide-recherche-storyboard',
  description: 'Vidéo 2 « Le Monde en Blocs » (la Grande Pyramide) : faits sourcés, inventaire du kit, 4 storyboards concurrents, jury, synthèse, vérification phrase par phrase',
  phases: [
    { title: 'Recherche', detail: '4 documentalistes (Sonnet) + inventaire du kit existant' },
    { title: 'Fiche de faits', detail: 'consolidation sourcée, idées reçues à éviter' },
    { title: 'Storyboards', detail: '4 angles indépendants' },
    { title: 'Jury', detail: '3 juges, 3 regards différents' },
    { title: 'Synthèse', detail: 'storyboard final + texte dirigé pour la voix' },
    { title: 'Vérification', detail: 'chaque phrase contre les sources + anachronismes, correction si besoin' },
  ],
}

const RACINE = 'C:/Users/Shadow/Documents/Projet video animation'

// ————————————————————————————— schémas —————————————————————————————
const FAITS = {
  type: 'object',
  properties: {
    faits: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          enonce: { type: 'string' },
          source_nom: { type: 'string' },
          source_url: { type: 'string' },
          fiabilite: { type: 'string', enum: ['solide', 'estimation', 'debattu', 'legende'] },
          note: { type: 'string' },
        },
        required: ['enonce', 'source_nom', 'source_url', 'fiabilite', 'note'],
      },
    },
    a_ne_pas_dire: { type: 'array', items: { type: 'string' } },
  },
  required: ['faits', 'a_ne_pas_dire'],
}

const PLAN = {
  type: 'object',
  properties: {
    id: { type: 'string', description: 'L01, L02…' },
    texte: { type: 'string', description: 'la phrase dite par la voix' },
    image: { type: 'string', description: 'ce qu on voit : décor, action, cadrage, mouvement de caméra, action calée sur quel mot' },
    mondo: { type: 'string', description: 'ce que fait Mondo dans ce plan, ou chaîne vide s il est absent' },
  },
  required: ['id', 'texte', 'image', 'mondo'],
}

const SB_BASE = {
  angle: { type: 'string' },
  titre: { type: 'string' },
  hook_ecran: { type: 'string' },
  phrases: { type: 'array', items: PLAN },
  briques_a_construire: { type: 'array', items: { type: 'string' } },
  briques_reutilisees: { type: 'array', items: { type: 'string' } },
  faits_utilises: { type: 'array', items: { type: 'string' } },
  pourquoi: { type: 'string' },
}
const SB = { type: 'object', properties: SB_BASE, required: Object.keys(SB_BASE) }

const SB_FINAL_PROPS = {
  ...SB_BASE,
  titres_alternatifs: { type: 'array', items: { type: 'string' } },
  texte_dirige: { type: 'string', description: 'le texte complet pour ElevenLabs, balises de jeu entre crochets en anglais' },
  simplifications_a_signaler: { type: 'array', items: { type: 'string' } },
  chapitres: {
    type: 'array',
    items: {
      type: 'object',
      properties: { id: { type: 'string' }, plans: { type: 'array', items: { type: 'string' } }, resume: { type: 'string' } },
      required: ['id', 'plans', 'resume'],
    },
  },
}
const SB_FINAL = { type: 'object', properties: SB_FINAL_PROPS, required: Object.keys(SB_FINAL_PROPS) }

const JURY = {
  type: 'object',
  properties: {
    notes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          angle: { type: 'string' },
          note: { type: 'number' },
          forces: { type: 'string' },
          faiblesses: { type: 'string' },
          a_greffer: { type: 'string', description: 'la meilleure idée à reprendre même si ce storyboard perd' },
        },
        required: ['angle', 'note', 'forces', 'faiblesses', 'a_greffer'],
      },
    },
    gagnant: { type: 'string' },
    conseils_synthese: { type: 'string' },
  },
  required: ['notes', 'gagnant', 'conseils_synthese'],
}

const VERDICT = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    verdict: { type: 'string', enum: ['exact', 'simplification_acceptable', 'trompeur', 'faux', 'non_factuel'] },
    explication: { type: 'string' },
    sources: { type: 'array', items: { type: 'string' } },
    correction: { type: 'string', description: 'reformulation proposée, ou chaîne vide' },
  },
  required: ['id', 'verdict', 'explication', 'sources', 'correction'],
}

const GLOBAL = {
  type: 'object',
  properties: {
    problemes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          gravite: { type: 'string', enum: ['bloquant', 'a_corriger', 'mineur'] },
          probleme: { type: 'string' },
          correction: { type: 'string' },
        },
        required: ['id', 'gravite', 'probleme', 'correction'],
      },
    },
  },
  required: ['problemes'],
}

// ————————————————————————————— textes communs —————————————————————————————
const CHAINE = `La chaîne : « Le Monde en Blocs » (@lemondeenblocs), shorts explicatifs verticaux francophones d'environ 40 s (YouTube Shorts, TikTok, Instagram), grand public curieux. Tout est rendu en 3D en BLOCS (voxels, façon jeu de construction, textures maison) avec une lumière de film (soleil bas, ombres douces, brume, profondeur de champ). Une vidéo par jour, plusieurs séries ; celle-ci ouvre la série CHANTIERS. Mascotte : Mondo, une petite planète en blocs à grand visage avec une lune carrée qui lui sert de main. Vidéo 1 (série ANIMAUX) : le plus grand barrage de castors du monde.
Sujet de la vidéo 2 (choisi par l'utilisateur) : la construction de la Grande Pyramide de Gizeh (Khéops), environ 2,3 millions de blocs en une vingtaine d'années.`

const DOC = `Tu es documentaliste pour une chaîne de shorts explicatifs. ${CHAINE}

Ta mission : rassembler des faits EXACTS et SOURCÉS sur l'axe indiqué plus bas. Utilise la recherche web (outils WebSearch et WebFetch : charge-les avec ToolSearch s'ils ne sont pas déjà disponibles). Privilégie les sources de référence : publications et sites d'égyptologues (Mark Lehner / AERA, Pierre Tallet, Zahi Hawass, Harvard Giza Project), revues scientifiques, musées, Britannica, Smithsonian, National Geographic, universités ; évite les blogs et les sites à sensation.
Pour chaque fait : l'énoncé précis (chiffres, unités, dates), la source (nom + URL que tu as réellement consultée), le niveau de fiabilité — solide (mesuré ou consensus), estimation (ordre de grandeur admis, donne la fourchette), debattu (hypothèses concurrentes), legende (idée reçue fausse ou invérifiable) — et une note sur les nuances (qui l'affirme, depuis quand, sur quelles hypothèses repose un calcul).
Liste aussi dans a_ne_pas_dire les idées reçues ou formulations fausses liées à ton axe. 12 à 20 faits. N'invente rien : si tu n'as pas pu ouvrir une source, dis-le dans la note. Ne modifie aucun fichier.`

const AXES = [
  {
    cle: 'chiffres',
    prompt: `AXE — les chiffres et les dimensions : nombre de blocs (d'où vient l'estimation de 2,3 millions, fourchettes), masse moyenne et maximale des blocs, masse totale, hauteur d'origine et actuelle, côté de la base, précision (orientation, niveau de la base), durée du chantier (d'où viennent les « 20 ans » : Hérodote, durée du règne de Khéops), dates, record de la plus haute construction humaine (pendant combien de temps, battu par quoi et quand), cadence « un bloc toutes les N minutes » (refais le calcul et donne ses hypothèses : jours travaillés par an, heures par jour), comparaisons parlantes et justes (terrains de football, immeubles, tour Eiffel…).`,
  },
  {
    cle: 'methode',
    prompt: `AXE — comment on l'a construite : carrières (calcaire local de Gizeh, calcaire fin de Tourah, granit d'Assouan : distances), outils (cuivre, dolérite, bois, cordes ; ni fer ni roue ni poulie : vérifie), transport (traîneaux ; sable mouillé : l'étude de 2014 et la peinture de la tombe de Djéhoutihotep, ce qu'elles montrent exactement ; bateaux, canaux, bassin portuaire ; le bras disparu du Nil dit « Ahramat », étude de 2024), le journal de Merer (papyrus du Ouadi el-Jarf, découverts en 2013 par Pierre Tallet : contenu exact, datation, ce qu'ils prouvent et ce qu'ils ne prouvent PAS), les rampes (hypothèses en présence, la rampe de la carrière de Hatnoub publiée en 2018, ce qui reste inconnu), la pose et l'ajustement des blocs.`,
  },
  {
    cle: 'batisseurs',
    prompt: `AXE — qui l'a construite : des ouvriers et non des esclaves (preuves : la ville des ouvriers de Heit el-Ghurab, les tombes des bâtisseurs, les squelettes soignés ; qui l'a établi et quand), effectifs (fourchettes modernes face aux 100 000 d'Hérodote), organisation (équipes, phyles, noms des équipes dans les graffitis comme « Amis de Khéops »), nourriture et rations (pain, bière, viande : chiffres de l'AERA), rotation et saisonnalité (travail pendant la crue ? vérifie si c'est établi ou débattu), Hémiounou (architecte présumé : quel degré de certitude), Khéops. D'où vient le mythe des esclaves (Hérodote, cinéma).`,
  },
  {
    cle: 'waouh',
    prompt: `AXE — faits étonnants et idées reçues utilisables pour l'accroche ou la chute, avec une fiabilité STRICTE : le revêtement de calcaire blanc poli et le sommet (aspect d'origine, ce qu'il est devenu, le pyramidion : or ou pas ?), les chronologies qui surprennent (Cléopâtre plus proche de nous que de la pyramide ; mammouths encore vivants sur l'île Wrangel : vérifie les dates), ScanPyramids (grand vide de 2017, couloir de 2023), les « huit faces », la seule des Sept Merveilles encore debout, le fait que le Sphinx et les deux autres grandes pyramides de Gizeh n'existaient PAS encore pendant le chantier de Khéops (vérifie), ce à quoi ressemblait le plateau à l'époque. Ajoute les anachronismes visuels fréquents à éviter (chameaux, roues, fouets, esclaves, outils en fer, etc.) en précisant ce qui est établi.`,
  },
]

const INVENTAIRE = `Tu prépares l'écriture du storyboard d'une nouvelle vidéo. ${CHAINE}

Fais l'INVENTAIRE de ce qui existe déjà dans le projet (${RACINE}) pour que les scénaristes écrivent des plans faisables. Lecture seule : ne modifie aucun fichier, ne lance aucun rendu.
À lire : src/blocs/PROCESS.md, src/blocs/castor/CONTRAT.md, src/blocs/barrage/CONTRAT.md ; le kit src/blocs/kit/ (Stage.tsx, World.tsx, voxel.ts, matieres.ts, saisons.ts, rig.tsx, camera.ts, textures.ts) ; la marque src/blocs/marque/index.ts, c/Mascotte.tsx, c/visage.ts, c/Studio.tsx, FinDeVideo.tsx ; le personnage humain src/blocs/persos/Humain.tsx et humain/poses.ts, humain/textures.ts ; la géographie src/blocs/geo/ (index.ts, Globe.tsx) ; l'habillage src/blocs/barrage/Habillage.tsx et habillage/ui.tsx ; un chapitre de la vidéo 1 pour voir comment un plan est écrit (src/blocs/barrage/chapitres/C2.tsx). Regarde aussi les images (outil Read) : out/blocs/barrage/barrage_v5_planche.png et deux ou trois images de out/blocs/marque/c/ pour voir Mondo.

Rends un texte en français de 600 à 900 mots, structuré ainsi :
1. Ce que le kit sait faire (décors en grilles de blocs, taille raisonnable d'un monde, eau, ciels et looks disponibles — y a-t-il un look désert ? —, effets, caméra).
2. Mondo : ce qu'il peut faire précisément (expressions, bouches de parole et synchro des lèvres, regard, lune-main qui montre, écrasement), comment on le pose dans une scène 3D du kit (échelle, éclairage), et ce qui manque pour qu'il serve de guide dans les scènes (entrée, sortie, pointer un objet, parler sur la voix).
3. L'humain en blocs : variantes, poses et actions existantes ; ce qu'il faudrait pour en faire un ouvrier égyptien (costume, actions : tirer une corde, verser de l'eau, tailler, porter) ; coût d'une petite foule.
4. Géographie et habillage réutilisables (globe, repères, compteur d'années, ligne de mesure, étiquettes, tampons).
5. Pour une vidéo sur la construction de la Grande Pyramide : ce qui se réutilise tel quel, les briques à construire (décors, personnages, objets, sons), et les plans à éviter parce qu'ils seraient coûteux ou laids avec ce moteur. Rappelle les points faibles relevés sur la vidéo 1.`

const REGLES = `RÈGLES D'ÉCRITURE (non négociables)
- 9 à 11 phrases courtes pour la voix, 580 à 660 caractères au total (espaces compris) : cela fait environ 38 s. Français oral, mots simples, une idée par phrase, au plus un chiffre fort par phrase. Compte tes caractères.
- L01 est l'accroche : une affirmation étonnante et VRAIE, comprise sans contexte en moins de 2 secondes. hook_ecran = le texte incrusté dès la toute première image, qui reprend L01 en 7 mots au plus, en capitales.
- Un plan par phrase : chaque plan est une image forte dans un monde en blocs. Alterne les échelles (très gros plan, plan moyen, grand recul), fais vivre la caméra, cale une action précise sur un mot précis de la phrase. Le sujet occupe au moins un quart de la largeur. Jamais de personnage figé.
- Mondo est GUIDE à 3 ou 4 moments, pas plus : il entre dans la scène, parle (ses lèvres suivent la voix à ce moment-là), montre avec sa lune, réagit. Il ne masque jamais le sujet, ne se place jamais dans le tiers bas de l'image (bande des sous-titres), et il est absent le reste du temps. Choisis les moments où il apporte vraiment quelque chose (accroche, chiffre fort, bascule, chute).
- La fin de marque (Mondo claque « ABONNE-TOI », la voix dit « À demain ! ») est ajoutée automatiquement après la dernière phrase : ne l'écris pas. Ta dernière phrase doit être une vraie chute.
- Pas d'introduction, pas de « saviez-vous que », pas d'appel à s'abonner, ne jamais nommer un jeu vidéo.
- Faits : uniquement ceux de la fiche. Une estimation se dit avec « environ » ou « près de ». Aucune légende, aucune hypothèse débattue présentée comme certaine (notamment la forme des rampes). L'image aussi doit être juste : pas de chameaux, pas de roues, pas de fouets, pas d'outils en fer, pas de Sphinx ni d'autres grandes pyramides de Gizeh pendant le chantier si la fiche dit qu'ils n'existaient pas encore.
- Faisabilité : tout est en blocs ; les personnages sont des pavés articulés à grand visage pixel ; une foule coûte cher, suggère-la par quelques ouvriers bien animés. Liste les briques à construire (décors, personnages, objets, sons) et celles que tu réutilises.

Pour le ton et la densité, voici la voix de la vidéo 1 (10 phrases, 38 s) :
« Ce barrage de castors se voit depuis l'espace. / 800 mètres : le plus long du monde. / Et pourtant, personne ne le connaissait. / En 2007, un chercheur le repère… sur Google Earth. / Il est perdu au fond du parc Wood Buffalo, sans route ni sentier. / Pour le bâtir : des branches, de la boue… et des dents orange, durcies au fer. / Le but : un lac assez profond pour que l'entrée de la hutte reste sous l'eau, même sous la glace. / En 1980, il n'existait pas. Dix ans plus tard, il était là. / Bâti par des générations de castors. / Le premier humain à marcher dessus ? C'était en 2014. »`

const ANGLES = [
  { cle: 'le-chiffre-fou', consigne: `ANGLE « le chiffre fou » : tout part du nombre de blocs et de la cadence que cela impose, jour après jour pendant une vingtaine d'années. La vidéo fait SENTIR ce rythme (un bloc posé, puis un autre, puis l'accéléré) et répond à « comment tenir cette cadence ? ».` },
  { cle: 'le-voyage-d-un-bloc', consigne: `ANGLE « le voyage d'un bloc » : on suit UN bloc, de la carrière jusqu'à sa place dans la pyramide (taille, traîneau, sable mouillé, bateau, montée, pose), puis on dézoome : il en reste des millions. Le bloc est le héros, le spectateur s'y attache.` },
  { cle: 'l-idee-recue', consigne: `ANGLE « l'idée reçue renversée » : non, ce ne sont pas des esclaves. L'accroche renverse ce que tout le monde croit, puis la vidéo montre qui étaient vraiment les bâtisseurs (équipes, ville, repas) et comment ils s'y prenaient.` },
  { cle: 'le-journal-du-chantier', consigne: `ANGLE « le journal de bord » : on a retrouvé le carnet d'un chef d'équipe du chantier, vieux de 4 500 ans. La vidéo est une enquête : ce que ce papyrus raconte, ce qu'on sait grâce à lui, et ce qu'on ignore encore.` },
]

const compte = sb => sb.phrases.map(p => p.texte).join(' ').length
const texteNarration = sb => sb.phrases.map(p => `${p.id} « ${p.texte} »`).join('\n')

// ————————————————————————————— 1. recherche + inventaire —————————————————————————————
phase('Recherche')
const brut = await parallel([
  ...AXES.map(a => () => agent(`${DOC}\n\n${a.prompt}`, { label: `faits:${a.cle}`, phase: 'Recherche', schema: FAITS, model: 'sonnet' })),
  () => agent(INVENTAIRE, { label: 'inventaire du kit', phase: 'Recherche' }),
])
const recherches = brut.slice(0, AXES.length)
const inventaire = brut[AXES.length] || '(inventaire indisponible : s appuyer sur src/blocs/PROCESS.md)'
const faitsParAxe = AXES.map((a, i) => ({ axe: a.cle, ...(recherches[i] || { faits: [], a_ne_pas_dire: [] }) }))
const nbFaits = faitsParAxe.reduce((n, a) => n + a.faits.length, 0)
log(`${nbFaits} faits collectés sur ${recherches.filter(Boolean).length}/${AXES.length} axes`)

// ————————————————————————————— 2. fiche de faits —————————————————————————————
phase('Fiche de faits')
const fiche = await agent(
  `Tu rédiges la FICHE DE FAITS d'un short sur la construction de la Grande Pyramide de Gizeh, à partir des relevés de quatre documentalistes (JSON ci-dessous). ${CHAINE}

Rends un texte en français (markdown, 700 à 1 100 mots), sans rien inventer et sans rien ajouter qui ne soit pas dans les relevés :
- Regroupe par thème (chiffres, méthode, bâtisseurs, faits étonnants). Chaque fait sur une ligne : l'énoncé, puis entre crochets sa fiabilité [solide], [estimation], [débattu], et le numéro de sa source.
- Quand deux relevés se contredisent, garde la valeur la mieux sourcée, donne la fourchette et dis-le.
- Pour chaque chiffre destiné à être dit à voix haute, propose la FORMULATION SÛRE (par exemple « environ 2,3 millions de blocs »).
- Une section « À NE PAS DIRE NI MONTRER » : légendes, hypothèses débattues, anachronismes visuels.
- Une section « Sources » numérotée (nom + URL).
Ne modifie aucun fichier.

RELEVÉS :
${JSON.stringify(faitsParAxe)}`,
  { label: 'fiche de faits', phase: 'Fiche de faits', model: 'sonnet' },
)

// ————————————————————————————— 3. quatre storyboards —————————————————————————————
phase('Storyboards')
const CONTEXTE = `${CHAINE}

FICHE DE FAITS (seule source autorisée) :
${fiche}

INVENTAIRE DE CE QUI EXISTE (pour écrire des plans faisables) :
${inventaire}`

const sbs = (await parallel(ANGLES.map(a => () =>
  agent(
    `Tu es scénariste de shorts explicatifs. Écris le storyboard complet de la vidéo selon l'angle imposé. Ne modifie aucun fichier.

${CONTEXTE}

${REGLES}

${a.consigne}
Dans le champ angle, écris exactement : ${a.cle}`,
    { label: `storyboard:${a.cle}`, phase: 'Storyboards', schema: SB },
  ),
))).filter(Boolean)
log(`${sbs.length} storyboards écrits : ${sbs.map(s => `${s.angle} (${compte(s)} car.)`).join(', ')}`)
if (!sbs.length) return { erreur: 'aucun storyboard écrit', fiche, inventaire }

// ————————————————————————————— 4. jury —————————————————————————————
phase('Jury')
const REGARDS = [
  { cle: 'rétention', consigne: `Tu juges la RÉTENTION sur un fil de shorts : l'accroche arrête-t-elle le pouce en 1,5 s ? Chaque phrase donne-t-elle envie d'entendre la suivante (question ouverte, tension, surprise) ? La chute paie-t-elle ? Y a-t-il un moment qu'on a envie de revoir ou de partager ? Le tout se comprend-il sans le son grâce à l'image et aux sous-titres ?` },
  { cle: 'image', consigne: `Tu juges l'IMAGE : chaque plan donne-t-il une image forte et belle dans un monde en blocs éclairé comme un film ? Les échelles alternent-elles ? Les actions sont-elles lisibles sur un téléphone ? Est-ce faisable avec le kit décrit dans l'inventaire, et à quel coût (briques à construire) ? Mondo est-il bien intégré aux scènes, sans masquer le sujet ?` },
  { cle: 'justesse et marque', consigne: `Tu juges la JUSTESSE et la MARQUE : chaque phrase et chaque image sont-elles conformes à la fiche de faits (estimations dites comme telles, aucune légende, aucun anachronisme visuel) ? Les mots sont-ils simples, une idée par phrase ? Les 3 ou 4 apparitions de Mondo valent-elles le coup (il guide, il n'est pas décoratif) ? La vidéo installe-t-elle bien la chaîne « Le Monde en Blocs » et la série CHANTIERS ? Les règles de longueur sont-elles tenues (580 à 660 caractères) ?` },
]
const juges = (await parallel(REGARDS.map(r => () =>
  agent(
    `Tu es juré d'un concours de storyboards pour un short de 40 s. Note chaque storyboard de 0 à 10, sans complaisance, selon TON regard uniquement. Ne modifie aucun fichier.

${r.consigne}

Pour chacun : forces, faiblesses, et la meilleure idée à greffer sur le gagnant même s'il perd. Puis désigne le gagnant et donne tes conseils pour la version finale.

${CONTEXTE}

${REGLES}

LES STORYBOARDS :
${JSON.stringify(sbs)}`,
    { label: `jury:${r.cle}`, phase: 'Jury', schema: JURY },
  ),
))).filter(Boolean)
const moyennes = sbs.map(s => {
  const ns = juges.map(j => (j.notes.find(n => n.angle === s.angle) || {}).note).filter(n => typeof n === 'number')
  return { angle: s.angle, moyenne: ns.length ? Math.round((ns.reduce((a, b) => a + b, 0) / ns.length) * 10) / 10 : null }
})
log(`Jury : ${moyennes.map(m => `${m.angle} ${m.moyenne}`).join(' · ')}`)

// ————————————————————————————— 5. synthèse —————————————————————————————
phase('Synthèse')
const synth = await agent(
  `Tu es le directeur d'écriture de la chaîne. À partir des storyboards concurrents et des avis du jury, écris LE storyboard final : pars du meilleur, greffe les meilleures idées des autres, corrige toutes les faiblesses relevées. Tu peux réécrire librement, mais chaque fait vient de la fiche. Ne modifie aucun fichier.

${CONTEXTE}

${REGLES}

EN PLUS, pour la version finale :
- titre + 3 titres_alternatifs (courts, sans putaclic mensonger).
- chapitres : regroupe les plans en 5 chapitres C1 à C5 de durée comparable (un agent construira chaque chapitre).
- simplifications_a_signaler : les raccourcis assumés, à mentionner dans la description de la vidéo.
- texte_dirige : le texte complet pour la voix de synthèse (une seule prise continue), exactement les mêmes phrases, chacune précédée d'une balise de jeu entre crochets EN ANGLAIS, avec « [short pause] » sur une ligne seule aux endroits voulus, les mots à appuyer en CAPITALES, des tirets et points de suspension pour le rythme. Modèle :
[Energetic documentary narrator, punchy, brisk pace] Ce barrage de castors se voit depuis L'ESPACE.

[short pause]

[Impressed] 800 mètres — le plus long du monde !

[Lower, intrigued tone] Et pourtant… personne ne le connaissait.
- Dans angle, écris « final ».

MOYENNES DU JURY : ${JSON.stringify(moyennes)}

AVIS DU JURY :
${JSON.stringify(juges)}

LES STORYBOARDS :
${JSON.stringify(sbs)}`,
  { label: 'storyboard final', phase: 'Synthèse', schema: SB_FINAL },
)
if (!synth) return { erreur: 'synthèse échouée', fiche, inventaire, sbs, juges, moyennes }

// ————————————————————————————— 6. vérification, correction —————————————————————————————
phase('Vérification')
const promptVerif = (p, sb) => `Tu es vérificateur de faits, sceptique par métier. Voici une phrase de la narration d'un short sur la construction de la Grande Pyramide de Gizeh, avec l'image qui l'accompagne.

PHRASE ${p.id} : « ${p.texte} »
IMAGE : ${p.image}

Narration complète, pour le contexte :
${texteNarration(sb)}

Cherche activement à RÉFUTER cette phrase : vérifie par toi-même sur le web (WebSearch et WebFetch, à charger avec ToolSearch si besoin), auprès d'au moins deux sources de référence indépendantes (égyptologues, revues, musées, Britannica, Smithsonian, National Geographic), chaque affirmation factuelle de la phrase ET de l'image. Refais les calculs s'il y en a.
Verdict : exact ; simplification_acceptable (raccourci honnête pour un short, précise lequel) ; trompeur (laisse croire quelque chose de faux, ou présente une hypothèse débattue comme certaine) ; faux ; non_factuel (phrase de liaison sans affirmation vérifiable). En cas de doute sérieux, choisis trompeur. Donne les URL consultées et, si le verdict est trompeur ou faux, une reformulation de longueur voisine. Reporte l'identifiant ${p.id} dans id. Ne modifie aucun fichier.`

const promptGlobal = sb => `Tu es conseiller historique sur un film d'animation en blocs consacré au chantier de la Grande Pyramide de Gizeh (vers 2600-2560 av. J.-C., IVe dynastie). Relis le storyboard ci-dessous, PLAN PAR PLAN, à la recherche :
- des anachronismes et erreurs visuelles (animaux, outils, matériaux, vêtements, bateaux, monuments qui n'existaient pas encore sur le plateau, aspect de la pyramide en chantier et terminée, paysage, Nil) ;
- des hypothèses débattues montrées comme des certitudes (forme des rampes, levage) ;
- des enchaînements qui laissent croire quelque chose de faux même si chaque phrase prise seule est exacte ;
- des contradictions entre la voix et l'image.
Vérifie sur le web ce dont tu n'es pas sûr (WebSearch, WebFetch, à charger avec ToolSearch si besoin). Pour chaque problème : l'identifiant du plan, la gravité (bloquant = erreur factuelle visible ; a_corriger ; mineur), le problème, la correction concrète. Liste vide si tout est juste. Ne modifie aucun fichier.

FICHE DE FAITS :
${fiche}

STORYBOARD :
${JSON.stringify({ hook_ecran: sb.hook_ecran, phrases: sb.phrases })}`

let final = synth
let verdicts = []
let problemesImage = []
let reserves = []
let aVerifier = final.phrases.map(p => p.id)
for (let tour = 1; tour <= 2; tour++) {
  const suffixe = tour > 1 ? ' (2e tour)' : ''
  const cibles = final.phrases.filter(p => aVerifier.includes(p.id))
  const res = await parallel([
    ...cibles.map(p => () => agent(promptVerif(p, final), { label: `vérif:${p.id}${suffixe}`, phase: 'Vérification', schema: VERDICT, model: 'sonnet' })),
    () => agent(promptGlobal(final), { label: `conseiller historique${suffixe}`, phase: 'Vérification', schema: GLOBAL }),
  ])
  const vs = res.slice(0, cibles.length).filter(Boolean)
  const glob = res[cibles.length]
  verdicts = verdicts.filter(v => !aVerifier.includes(v.id)).concat(vs)
  problemesImage = glob ? glob.problemes : problemesImage
  const mauvais = vs.filter(v => v.verdict === 'faux' || v.verdict === 'trompeur')
  const graves = (glob ? glob.problemes : []).filter(p => p.gravite !== 'mineur')
  const nb = compte(final)
  const horsGabarit = nb < 560 || nb > 690
  log(`Tour ${tour} : ${vs.length} phrases vérifiées, ${mauvais.length} à corriger, ${graves.length} problèmes d'image, ${nb} caractères`)
  if (!mauvais.length && !graves.length && !horsGabarit) break
  if (tour === 2) {
    reserves = [
      ...mauvais.map(v => `${v.id} : ${v.verdict} — ${v.explication}`),
      ...graves.map(p => `${p.id} (image) : ${p.probleme}`),
      ...(horsGabarit ? [`longueur : ${nb} caractères (visé 580 à 660)`] : []),
    ]
    log(`Il reste ${reserves.length} réserve(s) après deux tours : elles sont rapportées telles quelles`)
    break
  }
  const corrige = await agent(
    `Tu es le directeur d'écriture de la chaîne. Le storyboard final ci-dessous a été vérifié : corrige UNIQUEMENT ce qui doit l'être (phrases jugées fausses ou trompeuses, problèmes d'image bloquants ou à corriger, longueur) en gardant le rythme, l'accroche et la chute. Reprends les corrections proposées quand elles sont bonnes. Ne touche pas aux phrases jugées exactes. Mets à jour texte_dirige pour qu'il contienne exactement les phrases finales, ainsi que les listes de briques, les chapitres et simplifications_a_signaler. Rends le storyboard complet. Ne modifie aucun fichier.

LONGUEUR ACTUELLE : ${nb} caractères pour les phrases (visé : 580 à 660).

VERDICTS PHRASE PAR PHRASE :
${JSON.stringify(vs)}

PROBLÈMES D'IMAGE (conseiller historique) :
${JSON.stringify(glob ? glob.problemes : [])}

FICHE DE FAITS :
${fiche}

${REGLES}

STORYBOARD À CORRIGER :
${JSON.stringify(final)}`,
    { label: 'correcteur', phase: 'Vérification', schema: SB_FINAL },
  )
  if (!corrige) { reserves = ['le correcteur a échoué : corrections à faire à la main']; break }
  aVerifier = corrige.phrases
    .filter(p => { const o = final.phrases.find(x => x.id === p.id); return !o || o.texte !== p.texte || o.image !== p.image })
    .map(p => p.id)
  final = corrige
  if (!aVerifier.length) break
}

return {
  storyboard: final,
  caracteres: compte(final),
  verdicts,
  problemes_image: problemesImage,
  reserves,
  moyennes,
  jury: juges.map(j => ({ gagnant: j.gagnant, conseils: j.conseils_synthese })),
  concurrents: sbs.map(s => ({ angle: s.angle, titre: s.titre, hook: s.hook_ecran, phrases: s.phrases.map(p => p.texte) })),
  fiche,
  inventaire,
}
