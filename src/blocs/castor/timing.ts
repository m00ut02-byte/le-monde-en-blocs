// Minutage du test « barrage de castors » (30 images/s, vertical 1080×1920).
// SOURCE UNIQUE DE VÉRITÉ : tout le monde lit ces constantes, personne ne code de numéro d'image en dur.
// Recalé sur la voix réelle (voix.json, voix « fabien ») à l'assemblage :
//   L1 = 2,410 s (72,3 i), L2 = 1,955 s (58,7 i), L3 = 2,170 s (65,1 i).
// Valeurs écrites en clair (pas d'expressions) : audio/castor_son.py sait aussi les lire par expressions régulières.
// Si on change quoi que ce soit ici : relancer `python audio/castor_son.py` (recale son.json et refait mix.wav).

export const FPS = 30;
export const W = 1080;
export const H = 1920;

export type ShotId = 'A' | 'B' | 'C' | 'D' | 'E';
export type Shot = { id: ShotId; from: number; to: number; nom: string };

export const SHOTS: Record<ShotId, Shot> = {
  // A : hook, la bûche claque pendant « castors »
  A: { id: 'A', from: 0, to: 42, nom: 'gros plan : le castor pose une bûche (hook)' },
  // B : le recul part entre « depuis » (i 39) et « l'espace » (i 49) ; resserré (v2) : 1,3 s de « fouet » vers l'espace,
  //     pour ne pas laisser ~2 s sans voix ni mouvement entre L1 et L2
  B: { id: 'B', from: 42, to: 82, nom: "recul continu jusqu'au ciel : barrage, lac, forêt" },
  // C : L2 commence 4 images après l'arrivée en vue satellite ; on tient ~0,25 s après « long. »
  C: { id: 'C', from: 82, to: 152, nom: 'vue satellite : ligne de mesure « ≈ 800 m »' },
  // D : L3 commence 8 images après la coupe ; on coupe vers E à la fin de « castors. »
  D: { id: 'D', from: 152, to: 224, nom: 'retour au barrage : la famille au travail' },
  E: { id: 'E', from: 224, to: 262, nom: 'gros plan : le castor regarde la caméra, clin d’œil' },
};

/** Fin de la dernière phrase (i 225) + ~1,2 s pour le clin d'œil et son étincelle. */
export const DURATION = 262;

/** Phrases de la voix off (début/fin en images ; to = from + durée réelle arrondie au-dessus). */
export type Ligne = { id: string; texte: string; from: number; to: number };
export const VOIX: Ligne[] = [
  { id: 'L1', texte: "Ce barrage de castors se voit depuis l'espace.", from: 3, to: 76 },
  { id: 'L2', texte: 'Environ huit cents mètres de long.', from: 86, to: 145 },
  { id: 'L3', texte: 'Bâti par des générations de castors.', from: 160, to: 226 },
];

/** Longueur affichée par le compteur de la ligne de mesure (m) : « environ huit cents mètres ». */
export const MESURE_M = 800;

/** Images clés d'action (impacts, révélations) : le son et l'habillage s'y calent. */
export const BEATS = {
  /** la bûche frappe le barrage (sur « castors », i 20-30) */
  impactBuche: 24,
  /** départ du grand recul (whoosh), entre « depuis » et « l'espace » */
  departRecul: 44,
  /** début du tracé de la ligne de mesure (pendant « Environ ») */
  mesureDebut: 88,
  /** la mesure atteint 800 m (petit « ding »), juste après « huit cents » (fin i 113,5) */
  mesureFin: 116,
  /** claquement de queue du castor qui tasse la boue (plan D) */
  queueClaque: 155,
  /** clin d'œil final (regardeCamera démarre à clinOeil − CLIN_OEIL = E.from − 2) */
  clinOeil: 246,
};
