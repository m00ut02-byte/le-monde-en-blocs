export const meta = {
  name: 'veille-voix-tts',
  description: 'Recherche à jour (octobre 2026) des meilleures voix de synthèse pour narration française de shorts : local et cloud, vérification des licences et dates, synthèse',
  phases: [
    { title: 'Recherche', detail: '5 angles en parallèle (Sonnet)', model: 'sonnet' },
    { title: 'Vérification', detail: 'un vérificateur sceptique par candidat (Sonnet)', model: 'sonnet' },
    { title: 'Synthèse', detail: 'classement et recommandation' },
  ],
}

const CONTEXTE = `Date du jour : 10 octobre 2026. Contexte : un créateur francophone produit des shorts verticaux animés (≈ 40 s, 600-1000 caractères de narration), vise 1 à 2 vidéos par jour, monétisées (droit d'usage COMMERCIAL indispensable). Il trouve sa voix locale actuelle (Kyutai TTS 1.6B) trop robotique : intonations et fins de phrase aléatoires, manque de rythme. Il envisage ElevenLabs (formule Creator ≈ 22 €/mois, 121 000 crédits, modèle eleven_v4). Il veut connaître les AUTRES choix, en particulier le plus performant et le plus récent. Critères : naturel et rythme en FRANÇAIS (narration énergique de short documentaire), droit commercial, coût pour ~60 vidéos/mois (~60 000 à 120 000 caractères, reprises comprises), minutage des mots (sous-titres mot par mot), et pour le local : tourne sur Windows avec une RTX A4500 20 Go.
Méthode : charge WebSearch et WebFetch via ToolSearch ; utilise WebSearch en mode "extended" pour tout ce qui est récent (2026). Privilégie les sources primaires (fiche du modèle sur Hugging Face, dépôt GitHub et son fichier LICENSE, page de prix officielle, annonce officielle) et donne les URL. Distingue clairement ce qui est vérifié de ce qui est supposé. Ne modifie aucun fichier. Réponds en français.`

const CAND = {
  type: 'object',
  properties: {
    candidats: { type: 'array', items: { type: 'object', properties: {
      nom: { type: 'string', description: 'nom du modèle ou du service avec sa version' },
      editeur: { type: 'string' },
      type: { type: 'string', enum: ['local', 'cloud', 'les deux'] },
      date_sortie: { type: 'string', description: 'date de sortie de cette version (AAAA-MM si possible)' },
      francais: { type: 'string', description: 'support et qualité du français, avec preuve' },
      licence: { type: 'string' },
      usage_commercial: { type: 'string', enum: ['oui', 'non', 'sous conditions', 'inconnu'] },
      prix: { type: 'string', description: 'cloud : prix par 1 000 caractères ou par mois ; local : gratuit' },
      minutage_mots: { type: 'string', description: 'fournit-il le minutage des mots ?' },
      materiel: { type: 'string', description: 'local : VRAM, vitesse, Windows ? cloud : n/a' },
      points_forts: { type: 'string' },
      points_faibles: { type: 'string' },
      sources: { type: 'array', items: { type: 'string' } },
    }, required: ['nom', 'editeur', 'type', 'date_sortie', 'francais', 'licence', 'usage_commercial', 'prix', 'points_forts', 'points_faibles', 'sources'] } },
    notes: { type: 'string' },
  },
  required: ['candidats', 'notes'],
}

const ANGLES = [
  { key: 'local-recent', prompt: `Angle : modèles de synthèse vocale OPEN SOURCE / à poids ouverts, utilisables EN LOCAL, sortis ou mis à jour en 2026 (jusqu'à octobre 2026), qui parlent français. Cherche sur Hugging Face (tri par récence et tendances, catégorie text-to-speech), GitHub, r/LocalLLaMA, annonces des éditeurs. Liste les 6 à 10 meilleurs candidats pour une narration française expressive, avec date de sortie, licence exacte (usage commercial ?), taille/VRAM, clonage de voix ou voix fournies, contrôle de l'émotion et du rythme, minutage des mots.` },
  { key: 'classements', prompt: `Angle : classements et tests à l'aveugle de synthèse vocale à jour en octobre 2026 : TTS Arena (Hugging Face), Artificial Analysis Speech/TTS Arena, autres comparatifs sérieux, et évaluations spécifiques au FRANÇAIS si elles existent. Donne le haut du classement (modèles propriétaires ET ouverts), avec les scores/rangs et la date de la capture, et dis lesquels gèrent bien le français. Liste les 8 à 12 premiers comme candidats.` },
  { key: 'cloud', prompt: `Angle : services EN LIGNE concurrents d'ElevenLabs pour de la narration française en octobre 2026 : par exemple OpenAI (modèles TTS les plus récents), Google (Gemini TTS, Chirp), Microsoft Azure (voix HD), Cartesia Sonic, Hume Octave, MiniMax Speech, Inworld TTS, Fish Audio, Resemble, Mistral (Voxtral TTS s'il existe), Kyutai/Gradium, et tout nouvel entrant de 2026. Pour chacun : dernière version et date, qualité en français, prix par 1 000 caractères ou forfait, droit commercial, minutage des mots, contrôle du style/de l'émotion. Liste les 8 à 12 plus sérieux.` },
  { key: 'deja-reperes', prompt: `Angle : remettre à jour l'état (octobre 2026) des modèles déjà repérés par ce créateur. Jugés utilisables commercialement dans ses notes : Chatterbox Multilingual (Resemble AI, MIT), Qwen3-TTS (Apache 2.0), MOSS-TTS 1.7B (Apache 2.0), Kokoro (Apache 2.0), Higgs Audio / Higgs TTS 3 (Boson AI), Kyutai TTS 1.6B (CC-BY 4.0, installé). Écartés pour licence : XTTS-v2, F5-TTS, OmniVoice, Fish Speech / Fish S2, VibeVoice (Microsoft) / Kugel, voix Windows. Pour chacun : existe-t-il une version plus récente ? la licence a-t-elle changé ? qualité et expressivité en français d'après des retours récents ? Lesquels sont nettement plus expressifs que Kyutai TTS 1.6B ? Liste-les tous comme candidats, avec leur dernière version.` },
  { key: 'elevenlabs', prompt: `Angle : ElevenLabs en octobre 2026 : qu'est-ce que le modèle eleven_v4 (date de sortie, nouveautés par rapport à eleven_v3 : balises de jeu, stabilité, français, longueur maximale), quel modèle est recommandé pour de la narration française rythmée, coût réel en crédits par caractère selon le modèle, droit commercial selon la formule, minutage des mots (API with-timestamps / alignement), et les critiques récentes (prix, artefacts). Liste comme candidats les modèles ElevenLabs pertinents (v4, v3, multilingual v2, flash/turbo) séparément.` },
]

phase('Recherche')
const found = (await parallel(ANGLES.map((a) => () => agent(`${CONTEXTE}\n\n${a.prompt}`, { label: `recherche:${a.key}`, phase: 'Recherche', model: 'sonnet', schema: CAND }).then((r) => (r ? { angle: a.key, ...r } : null))))).filter(Boolean)

// Fusion des doublons (même modèle cité par plusieurs angles)
const norm = (s) => s.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, '')
const merged = new Map()
for (const r of found) {
  for (const c of r.candidats) {
    const k = norm(c.nom)
    if (!merged.has(k)) merged.set(k, { nom: c.nom, mentions: 0, fiches: [] })
    const m = merged.get(k)
    m.mentions++
    m.fiches.push({ angle: r.angle, ...c })
  }
}
const all = [...merged.values()].sort((a, b) => b.mentions - a.mentions)
const MAX = 22
const aVerifier = all.slice(0, MAX)
if (all.length > MAX) log(`Vérification limitée aux ${MAX} candidats les plus cités ; non vérifiés : ${all.slice(MAX).map((c) => c.nom).join(', ')}`)
log(`${all.length} candidats distincts, ${aVerifier.length} à vérifier`)

const VERDICT = {
  type: 'object',
  properties: {
    nom: { type: 'string' },
    existe: { type: 'boolean', description: 'le modèle/la version existe bien et est disponible aujourd’hui' },
    date_sortie: { type: 'string' },
    francais: { type: 'string', description: 'français officiellement pris en charge ? qualité rapportée ?' },
    usage_commercial: { type: 'string', enum: ['oui', 'non', 'sous conditions', 'inconnu'] },
    licence_detail: { type: 'string' },
    prix_ou_materiel: { type: 'string', description: 'cloud : prix vérifié ; local : VRAM et compatibilité Windows / RTX A4500 20 Go' },
    minutage_mots: { type: 'string' },
    corrections: { type: 'string', description: 'ce qui était faux ou exagéré dans les fiches' },
    fiabilite: { type: 'string', enum: ['haute', 'moyenne', 'basse'] },
    sources: { type: 'array', items: { type: 'string' } },
  },
  required: ['nom', 'existe', 'date_sortie', 'francais', 'usage_commercial', 'licence_detail', 'prix_ou_materiel', 'corrections', 'fiabilite', 'sources'],
}

phase('Vérification')
const verifs = (await parallel(aVerifier.map((c) => () => agent(`${CONTEXTE}

Tu es un vérificateur SCEPTIQUE. Voici ce que d'autres agents affirment sur « ${c.nom} » (${c.mentions} fiche(s)) :
${JSON.stringify(c.fiches, null, 1)}

Essaie de RÉFUTER chaque affirmation importante en allant aux sources primaires : le modèle et cette version existent-ils vraiment et sont-ils disponibles aujourd'hui ? date de sortie exacte ? la licence (lis le fichier LICENSE ou la fiche du modèle, y compris la licence des POIDS et des voix fournies, pas seulement du code ; pour un service : les conditions d'utilisation de la formule concernée) autorise-t-elle des vidéos monétisées ? le français est-il officiellement pris en charge et que disent les retours récents sur sa qualité ? prix actuel ou matériel requis (VRAM, Windows) ? fournit-il le minutage des mots ? En cas de doute, dis « inconnu » plutôt que de supposer.`, { label: `vérif:${c.nom.slice(0, 28)}`, phase: 'Vérification', model: 'sonnet', schema: VERDICT }).then((v) => (v ? { ...v, mentions: c.mentions, fiches: c.fiches } : null))))).filter(Boolean)

phase('Synthèse')
const compact = verifs.map((v) => ({ nom: v.nom, existe: v.existe, date: v.date_sortie, francais: v.francais, commercial: v.usage_commercial, licence: v.licence_detail, prix_ou_materiel: v.prix_ou_materiel, minutage: v.minutage_mots, corrections: v.corrections, fiabilite: v.fiabilite, sources: v.sources, type: v.fiches[0] && v.fiches[0].type, points_forts: v.fiches.map((f) => f.points_forts).join(' | '), points_faibles: v.fiches.map((f) => f.points_faibles).join(' | ') }))
const synth = await agent(`${CONTEXTE}

Voici les candidats VÉRIFIÉS (les vérificateurs ont corrigé les fiches ; fie-toi à eux) :
${JSON.stringify(compact, null, 1)}

Notes des chercheurs (classements, contexte) :
${found.map((r) => `[${r.angle}] ${r.notes}`).join('\n')}

Rédige la réponse pour l'utilisateur, en français simple, courte et directe (il n'est pas technicien : pas de jargon, explique en une demi-phrase tout terme technique indispensable) :
1) Réponse directe : quel est aujourd'hui le plus performant et le plus récent, côté services en ligne et côté local (gratuit), pour SON besoin (narration française rythmée, droit commercial).
2) Un tableau de 6 à 8 lignes max : Nom | En ligne ou local | Sorti le | Français | Droit commercial | Coût pour lui (≈ 60 vidéos/mois) | Minutage des mots | Verdict en 5 mots. Écarte ce qui n'existe pas, n'a pas de droit commercial clair, ou ne parle pas bien français (liste les écartés en une ligne avec la raison).
3) Ta recommandation par rapport à ElevenLabs Creator à 22 €/mois, et un essai comparatif concret à faire (même texte, 2 ou 3 candidats).
4) Les incertitudes qui restent (ce qui n'a pas pu être vérifié).
Cite les URL des sources principales à la fin. N'invente rien : si une information est « inconnu », dis-le.`, { label: 'synthèse', phase: 'Synthèse', effort: 'high' })

return { synthese: synth, verifs: compact, non_verifies: all.slice(MAX).map((c) => c.nom) }
