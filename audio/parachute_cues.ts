// Extraction du minutage et des repères sonores de la vidéo « les castors parachutés » pour les scripts audio.
// Lancement (les scripts Python le font eux-mêmes) :
//   npx esbuild audio/parachute_cues.ts --bundle --platform=node --format=cjs --outfile=out/blocs/parachute/mix_tmp/cues.cjs --log-level=error
//   node out/blocs/parachute/mix_tmp/cues.cjs
// Imprime un JSON entre marqueurs : { fps, duration, gap_min, voix[] (avec mots en images globales), shots, chapitres, cues[], fin }.
// `fin` = la fin de marque : { from, to, duree, impact, cues (CUES_FIN, images LOCALES), voix (calage du fichier a_demain.mp3) }.
import { CHAPITRES, DURATION, FIN_MARQUE, FPS, GAP_MIN, SHOTS, VOIX } from '../src/blocs/parachute/timing';
import { CUES_FIN, FIN_DUREE, FIN_IMPACT, calageVoixFin } from '../src/blocs/marque/FinDeVideo';
import { CUES_C1 } from '../src/blocs/parachute/chapitres/C1';
import { CUES_C2 } from '../src/blocs/parachute/chapitres/C2';
import { CUES_C3 } from '../src/blocs/parachute/chapitres/C3';
import { CUES_C4 } from '../src/blocs/parachute/chapitres/C4';
import { CUES_C5 } from '../src/blocs/parachute/chapitres/C5';

const cues = [
  ...CUES_C1.map((c) => ({ ...c, chap: 'C1' })),
  ...CUES_C2.map((c) => ({ ...c, chap: 'C2' })),
  ...CUES_C3.map((c) => ({ ...c, chap: 'C3' })),
  ...CUES_C4.map((c) => ({ ...c, chap: 'C4' })),
  ...CUES_C5.map((c) => ({ ...c, chap: 'C5' })),
];

const sortie = {
  fps: FPS,
  duration: DURATION,
  gap_min: GAP_MIN,
  voix: VOIX.map((l) => ({
    id: l.id, from: l.from, to: l.to, fichier: l.fichier, duree_s: l.duree_s, texte: l.texte, affiche: l.affiche,
    mots: l.mots.map((m) => ({ mot: m.mot, image: l.from + Math.round(m.debut_s * FPS), fin: l.from + Math.round(m.fin_s * FPS) })),
  })),
  shots: Object.values(SHOTS).map((s) => ({ id: s.id, from: s.from, to: s.to, nom: s.nom })),
  chapitres: Object.values(CHAPITRES).map((c) => ({ id: c.id, from: c.from, to: c.to })),
  cues,
  fin: { from: FIN_MARQUE.from, to: FIN_MARQUE.to, duree: FIN_DUREE, impact: FIN_IMPACT, cues: CUES_FIN, voix: calageVoixFin(2) },
};

// Marqueurs pour retrouver le JSON même si un module imprime autre chose pendant son chargement.
process.stdout.write('\n@@JSON_DEBUT@@' + JSON.stringify(sortie) + '@@JSON_FIN@@\n');
