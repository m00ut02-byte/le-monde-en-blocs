import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../kit/Stage';
import { project } from '../../kit/camera';
import type { V3 } from '../../kit/camera';
import { Humain } from '../../persos/Humain';
import { CERCLES_S03, FondMarin, LOOK_MER_JOUR, REPERES_FOND as RF } from '../decors/index';
import { LigneMetres, SuiteTampons, TAMPON_CLAQUE } from '../habillage/index';
import { H, W } from '../timing';
import type { Cue } from '../timing';
import sons from '../sons.json';
import {
  ARRET, AUTRE, CAP_A, DIAMETRE, ECLAIRE, GRATTE, LABYRINTHE, LAMPES, LIGNE, PENDANT, PERSONNE, PLONGEURS_S01, REVELE, S1, S2, S3, TAMPONS, V_NAGE,
  camS01, camS02, camS03, hauteurPlongeur, xPlongeur, posNageur, sat,
} from './c1/cameras';

// Chapitre C1 de la vidéo 9 (l'ENQUÊTE commence) : S01 (deux plongeurs descendent, lampes allumées ; sur « cercle »
// la caméra bascule en plongée et révèle le grand cercle parfait, les plongeurs restent sur les côtés), S02 (vue de
// dessus qui descend vers le centre, ligne « 2 M » sur le diamètre, le labyrinthe s'éclaire sur « labyrinthe »),
// S03 (un 2e puis un 3e cercle plus loin, tampons 1995 → 2010, un plongeur se gratte le masque sur « personne »).
// f = image GLOBALE. Aucun numéro d'image en dur : tout suit SHOTS / motDe (voir c1/cameras.ts).

const rad = (d: number) => (d * Math.PI) / 180;
/** brume repoussée : les cercles lointains doivent se lire (S01 en descente, S03) */
const LOOK_LOIN = { ...LOOK_MER_JOUR, fogNear: 18, fogFar: 220 };

// ———————————————————————————— S01 ————————————————————————————
const sequenceS01 = (i: 0 | 1) => {
  const r = i === 1 ? 9 : 0;
  return [
    { de: 0, action: 'descend' as const, lampe: false },
    { de: LAMPES[i] - S1.from - r, action: 'descend' as const, lampe: true, fondu: 0 },
    { de: ECLAIRE - S1.from - r, action: 'eclaire' as const, fondu: 16, balaye: i === 0 ? 30 : 24, cote: (i === 0 ? -1 : 1) as 1 | -1 },
  ];
};
const PlanS01: React.FC<{ f: number }> = ({ f }) => (
  <Stage width={W} height={H} cam={camS01(f)} look={LOOK_LOIN} shadowSize={RF.ombres.s01} shadowCenter={[0, 0, 0]} frame={f}>
    <FondMarin f={f} cercles={[{ caustiques: 1 }]} />
    {PLONGEURS_S01.map((p, i) => (
      <group key={i} position={[xPlongeur(i as 0 | 1, f), hauteurPlongeur(i as 0 | 1, f), p.z]} scale={10}>
        <Humain f={f - S1.from - (i === 1 ? 9 : 0)} sequence={sequenceS01(i as 0 | 1)} tenue="plongeur" variante={i === 0 ? '0' : '1'} yaw={p.yaw} graine={i === 0 ? 'pg_p1' : 'pg_p2'} />
      </group>
    ))}
  </Stage>
);

// ———————————————————————————— S02 ————————————————————————————
const centreS02 = (f: number) => sat((f - LABYRINTHE + 2) / 12);
const PlanS02: React.FC<{ f: number }> = ({ f }) => (
  <Stage width={W} height={H} cam={camS02(f)} look={LOOK_MER_JOUR} shadowSize={RF.ombres.s02} shadowCenter={[0, 0, 0]} frame={f}>
    <FondMarin f={f} cercles={[{ centre: centreS02(f) }]} />
  </Stage>
);
const LigneS02: React.FC<{ f: number }> = ({ f }) => {
  const c = camS02(f);
  const pts = DIAMETRE.map((p) => project(c, p, W, H));
  return <LigneMetres f={f} points={pts.map((p) => ({ x: p.x, y: p.y }))} debut={LIGNE.debut} fin={LIGNE.fin} sortie={LIGNE.sortie} />;
};

// ———————————————————————————— S03 ————————————————————————————
/** place `at` pour que le corps soit à `p` malgré l'avance de nage que le Humain ajoute le long de son cap */
const corrige = (p: V3, yaw: number, avance: number): V3 => [p[0] - Math.sin(rad(yaw)) * avance, p[1], p[2] - Math.cos(rad(yaw)) * avance];
const NageurA: React.FC<{ f: number }> = ({ f }) => {
  const l = f - S3.from;
  const yaw = CAP_A(f);
  const seq = [
    { de: 0, action: 'nage' as const, lampe: true },
    { de: GRATTE - S3.from, action: 'gratteMasque' as const, fondu: 12 },
  ];
  // l'avance interne : nage jusqu'à GRATTE (le Humain l'ajoute dans son repère)
  const av = V_NAGE * Math.min(l, GRATTE - S3.from);
  const p = posNageur(0, f);
  return (
    <group position={corrige(p, yaw, av)} scale={10}>
      <Humain f={l} sequence={seq} tenue="plongeur" variante="0" yaw={yaw} graine="pg_p1" />
    </group>
  );
};
const NageurB: React.FC<{ f: number }> = ({ f }) => {
  const l = f - S3.from;
  const p = posNageur(1, f);
  return (
    <group position={corrige(p, 196, V_NAGE * l)} scale={10}>
      <Humain f={l} retard={7} action="nage" lampe tenue="plongeur" variante="1" yaw={196} graine="pg_p2" />
    </group>
  );
};
const PlanS03: React.FC<{ f: number }> = ({ f }) => (
  <Stage width={W} height={H} cam={camS03(f)} look={LOOK_LOIN} shadowSize={RF.ombres.s03} shadowCenter={[2, 0, -30]} frame={f}>
    <FondMarin f={f} cercles={CERCLES_S03} />
    <NageurA f={f} />
    <NageurB f={f} />
  </Stage>
);

// ———————————————————————————— le chapitre ————————————————————————————
export const C1: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill style={{ background: '#0f3f4c' }}>
    {f < S2.from ? <PlanS01 f={f} /> : f < S3.from ? <PlanS02 f={f} /> : <PlanS03 f={f} />}
    {f >= S2.from && f < S3.from ? <LigneS02 f={f} /> : null}
    {f >= S3.from ? <SuiteTampons f={f} debuts={TAMPONS.map((t) => t - TAMPON_CLAQUE)} fin={PERSONNE - 8} /> : null}
  </AbsoluteFill>
);

// ———————————————————————————— les repères sonores ————————————————————————————
type Son = { repere_s?: Record<string, number | number[]>; duree_s?: number; gain_db_conseille?: number };
const s = sons as unknown as Record<string, Son>;
const im = (x: number) => Math.round(x * 30);
const rep = (id: string, k: string) => {
  const v = s[id].repere_s?.[k] ?? 0;
  return im(Array.isArray(v) ? v[0] : v);
};
const gain = (id: string, d = 0) => (s[id].gain_db_conseille ?? 0) + d;
const palme = (n: string, image: number, d: number, note: string): Cue => {
  const id = n.endsWith('a') ? 'palme_a' : 'palme_b';
  return { id: n, image: image - rep(id, 'pic'), son: id, gain_db: gain(id, d), note };
};

export const CUES_C1: Cue[] = [
  // ambiance de mer, très basse, en boucle sous tout le chapitre
  { id: 'c1_mer_1', image: S1.from, son: 'ambiance_mer', gain_db: gain('ambiance_mer', -6), note: 'boucle (12 s) sous S01-S03' },
  { id: 'c1_mer_2', image: S1.from + im(12), son: 'ambiance_mer', gain_db: gain('ambiance_mer', -6), note: `suite de la boucle (jusqu'à ${S3.to})` },
  // S01 : descente
  palme('s01_palme_a', S1.from + 8, -4, 'coup de palmes (descente)'),
  { id: 's01_lampe1', image: LAMPES[0] - rep('lampe_clic', 'clic'), son: 'lampe_clic', gain_db: gain('lampe_clic', -4), note: 'lampe du plongeur de gauche' },
  { id: 's01_lampe2', image: LAMPES[1] - rep('lampe_clic', 'clic'), son: 'lampe_clic', gain_db: gain('lampe_clic', -7), note: 'lampe du plongeur de droite' },
  { id: 's01_bulles1', image: S1.from + 26, son: 'bulles_detendeur_a', gain_db: gain('bulles_detendeur_a', -3), note: 'grappe de bulles du détendeur' },
  palme('s01_palme_b', S1.from + 40, -5, 'coup de palmes'),
  palme('s01_palme_a2', S1.from + 66, -6, 'coup de palmes'),
  { id: 's01_revelation', image: REVELE - rep('revelation', 'debut'), son: 'revelation', gain_db: gain('revelation'), note: 'le cercle parfait se dévoile (pic au bout de la bascule)' },
  { id: 's01_bulles2', image: REVELE + 40, son: 'bulles_detendeur_b', gain_db: gain('bulles_detendeur_b', -5), note: 'bulles, plongeurs en suspension' },
  // S02 : la mesure, le labyrinthe
  { id: 's02_coupe', image: S2.from - rep('whoosh_coupe_a', 'arrivee'), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -3), note: 'coupe S01 → S02' },
  { id: 's02_tics', image: LIGNE.fin - im(s.tics_roulement_court.duree_s ?? 1), son: 'tics_roulement_court', gain_db: gain('tics_roulement_court', -4), note: 'la ligne se déroule (0 → 2 M), finit sur le claquement' },
  { id: 's02_claque', image: LIGNE.fin - rep('pop_etiquette_a', 'pop'), son: 'pop_etiquette_a', gain_db: gain('pop_etiquette_a'), note: '« 2 M » claque' },
  { id: 's02_labyrinthe', image: LABYRINTHE - rep('ding', 'ding'), son: 'ding', gain_db: gain('ding', 2), note: 'le labyrinthe du centre s’éclaire' },
  // S03 : d'autres cercles, quinze ans de mystère
  { id: 's03_coupe', image: S3.from - rep('whoosh_coupe_b', 'arrivee'), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -3), note: 'coupe S02 → S03' },
  palme('s03_palme_b', S3.from + 6, -4, 'les plongeurs nagent'),
  palme('s03_palme_a', S3.from + 28, -6, 'coup de palmes'),
  { id: 's03_cercle2', image: AUTRE[0] - rep('revelation', 'debut') - 4, son: 'revelation', gain_db: gain('revelation', -7), note: 'un 2e cercle' },
  { id: 's03_cercle3', image: AUTRE[1] - rep('revelation', 'debut') - 4, son: 'revelation', gain_db: gain('revelation', -9), note: 'un 3e cercle' },
  ...TAMPONS.map((t, i) => ({ id: `s03_tampon${i + 1}`, image: t - rep('tampon_eau', 'impact'), son: 'tampon_eau', gain_db: gain('tampon_eau', i === 3 ? 0 : -2), note: `tampon ${['1995', '2000', '2005', '2010'][i]}` })),
  { id: 's03_bulles', image: ARRET, son: 'bulles_detendeur_a', gain_db: gain('bulles_detendeur_a', -4), note: 'le plongeur s’arrête et se retourne' },
  { id: 's03_gratte', image: PERSONNE - rep('gratte_tete', 'grattements'), son: 'gratte_tete', gain_db: gain('gratte_tete'), note: 'il se gratte le masque sur « personne », « hmm »' },
].sort((a, b) => a.image - b.image);

/** Temps forts du chapitre (images globales). */
export const REPERES_C1 = { revele: REVELE, ligne: LIGNE, labyrinthe: LABYRINTHE, autres: AUTRE, tampons: TAMPONS, gratte: GRATTE, personne: PERSONNE, pendant: PENDANT };
