import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../kit/Stage';
import { mixCam, shake } from '../../kit/camera';
import type { Cam, V3 } from '../../kit/camera';
import { LOOK_TRAIN } from '../decors/index';
import { TAMPON_CLAQUE, TamponAnnee } from '../habillage/index';
import { H, SHOTS, W, motDe } from '../timing';
import type { Cue } from '../timing';
import sons from '../sons.json';
import { DETACHE, E, HOMME, MondeC1, PROJ_ON, T, TIRE, boucheElmer, brasAt, doux, im, qTech, sat } from './c1/monde';
import * as THREE from 'three';
import { BRAS_ELMER, repereHumain } from '../../persos/Humain';

// Chapitre C1 de la vidéo 7 (l'ACCROCHE) : S01 (1976, l'équipe de télé dans le train fantôme, travelling avant vers
// la silhouette fluo), S02 (le technicien tire le « mannequin », le bras se détache), S03 (gros plan : un os ; zoom
// sur le visage ; « homme » : coup sourd, il lâche et recule). f = image GLOBALE. Rien en dur : tout suit timing.ts.

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const cam = (pos: V3, target: V3, fov: number, bokeh?: number): Cam => ({ pos, target, fov, ...(bokeh ? { bokeh } : {}) });
/** caméra portée : un léger flottement */
const vit = (c: Cam, f: number, k = 1): Cam => {
  const d: V3 = [0.025 * k * Math.sin(f / 23), 0.018 * k * Math.sin(f / 31 + 1), 0];
  return { ...c, pos: add(c.pos, d), target: add(c.target, d) };
};

// ——— S01 : travelling avant, Elmer de plus en plus gros au centre-droit ———
const S01_A = cam([0.3, 1.25, 8.8], [0.05, 1.75, -3.2], 50);
const S01_B = cam([1.0, 1.3, 5.0], [1.9, 1.7, -3.2], 40);
function camS01(f: number): Cam {
  const u = doux(sat(f / (SHOTS.S01.to - SHOTS.S01.from)));
  return vit(shake(mixCam(S01_A, S01_B, u), f, PROJ_ON, 0.04, 9, 8), f);
}

// ——— S02 : plan moyen, le technicien de profil à gauche, Elmer de face à droite ———
const S02_A = cam([2.2, 1.5, 3.0], [1.7, 1.4, -3.1], 42);
const S02_B = cam([2.15, 1.52, 2.2], [1.72, 1.42, -3.1], 42);
function camS02(f: number): Cam {
  const u = doux(sat((f - SHOTS.S02.from) / (DETACHE - SHOTS.S02.from)));
  return vit(shake(mixCam(S02_A, S02_B, u), f, DETACHE, 0.09, 10, 7), f);
}

/** le bout de l'os (monde) d'après la prise du poignet (rotations en degrés, ordre YXZ comme Joint) */
function osDuBras(b: { at: V3; rot: V3 }): V3 {
  const r = Math.PI / 180;
  const v = new THREE.Vector3(...BRAS_ELMER.os).applyEuler(new THREE.Euler(b.rot[0] * r, b.rot[1] * r, b.rot[2] * r, 'YXZ'));
  return [b.at[0] + v.x, b.at[1] + v.y, b.at[2] + v.z];
}

// ——— S03 : le bras (l'os), puis le visage, puis « homme » : recul ———
const VISAGE = motDe('L03', 'Ce') - 4;
const OS = motDe('L03', 'os');
function camS03(f: number): Cam {
  if (f < VISAGE) {
    // le visage effrayé du technicien et le bras qu'il tient, puis la caméra descend et s'approche de l'os (« os »)
    const g = SHOTS.S03.from + 20;
    const b = brasAt(g)!;
    const tete = repereHumain('bouche', qTech(g)) ?? add(b.at, [-0.3, 0.45, 0]);
    const u = doux(sat((f - SHOTS.S03.from) / (OS - SHOTS.S03.from)));
    const os = osDuBras(b);
    const large: V3 = [(tete[0] + os[0]) / 2, (tete[1] + os[1]) / 2 + 0.05, (tete[2] + os[2]) / 2];
    const cible: V3 = [large[0] + (os[0] + 0.0 - large[0]) * u, large[1] + (os[1] - 0.1 - large[1]) * u, large[2] + (os[2] - large[2]) * u];
    const d = 3.4 - 1.4 * u;
    return vit(cam(add(cible, [0.45 * d, 0.05, 0.89 * d]), cible, 36, 2.2), f, 0.6);
  }
  const bo = boucheElmer(VISAGE);
  const visage: V3 = add(bo, [0, 0.08, 0]);
  if (f < HOMME) {
    const u = doux(sat((f - VISAGE) / (HOMME - VISAGE)));
    const d = 3.7 - 1.0 * u;
    return vit(cam(add(visage, [-0.15 * d, -0.05, d]), visage, 34, 2.2), f, 0.4);
  }
  // « homme » : coup sourd, la caméra encaisse et recule pour montrer le technicien qui lâche et recule
  const u = doux(sat((f - HOMME - 3) / 18));
  const proche = cam(add(visage, [-0.15 * 2.7, -0.05, 2.7]), visage, 34, 2.2);
  const large = cam([1.95, 1.5, 2.4], [1.6, 1.3, -3.0], 44);
  return shake(mixCam(proche, large, u), f, HOMME, 0.12, 9, 6);
}

export function camC1(f: number): Cam {
  return f < SHOTS.S02.from ? camS01(f) : f < SHOTS.S03.from ? camS02(f) : camS03(f);
}

const TAMPON = motDe('L01', '1976') - TAMPON_CLAQUE;

export const C1: React.FC<{ f: number }> = ({ f }) => {
  const c = camC1(f);
  const proche = f >= SHOTS.S03.from && f < HOMME + 3;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={W} height={H} cam={c} look={LOOK_TRAIN} frame={f} shadowSize={proche ? 3 : 8} shadowCenter={E}>
        <MondeC1 f={f} proche={proche} />
        {/* S03 : la lampe de poche du technicien sur l'os (bloc blanc net, pas violet) */}
        {f >= SHOTS.S03.from && f < VISAGE + 2 && brasAt(f) ? (
          <pointLight position={add(osDuBras(brasAt(f)!), [0.35, 0.25, 0.55])} color="#fff4e2" intensity={2.4} distance={1.4} decay={1.5} />
        ) : null}
      </Stage>
      {f < SHOTS.S02.from ? <TamponAnnee f={f} debut={TAMPON} fin={SHOTS.S01.to - 14} x={300} y={1010} /> : null}
    </AbsoluteFill>
  );
};

// ——— les repères sonores ———
const s = sons as Record<string, { repere_s?: Record<string, number | number[]> }>;
const rep = (id: string, k: string) => im(s[id].repere_s![k] as number);
export const CUES_C1: Cue[] = [
  { id: 'c1_ambiance', image: 0, son: 'ambiance_train_fantome', note: 'boucle sous tout le chapitre (S01-S03)' },
  { id: 'c1_camera16', image: 0, son: 'camera_16mm', note: 'boucle, la caméra de télé tourne (S01-S03, bas)' },
  { id: 's01_neon', image: 0, son: 'neon_gresille', note: 'le néon qui grésille dès l’image 0' },
  { id: 's01_tampon', image: TAMPON + TAMPON_CLAQUE, son: 'tampon_claque', note: 'tampon « 1976 »' },
  { id: 's01_wagonnet', image: 24, son: 'grincement_wagonnet', note: 'le wagonnet monstre recule en grinçant' },
  { id: 's01_projecteurs', image: PROJ_ON, son: 'claquement_projecteur', note: 'les projecteurs claquent sur « tourne »' },
  { id: 's01_rire', image: motDe('L01', 'train') - rep('rire_carton_loin', 'premier_ha'), son: 'rire_carton_loin', gain_db: -14, note: 'les cartons rient au loin sur « train fantôme »' },
  { id: 's02_coupe', image: SHOTS.S02.from - rep('whoosh_coupe_a', 'arrivee'), son: 'whoosh_coupe_a', note: 'coupe S01 → S02' },
  { id: 's02_corde', image: TIRE, son: 'corde_grince', note: 'le technicien tire le mannequin, la corde grince' },
  { id: 's02_craque', image: DETACHE, son: 'bras_craque', note: 'le bras se détache sur « détache »' },
  { id: 's03_coupe', image: SHOTS.S03.from - rep('whoosh_coupe_b', 'arrivee'), son: 'whoosh_coupe_b', note: 'coupe S02 → S03 : gros plan du bras' },
  { id: 's03_rire', image: VISAGE - 30, son: 'rire_carton_loin', gain_db: -20, note: 'très bas, avant la révélation' },
  { id: 's03_homme', image: HOMME, son: 'coup_sourd', note: '« homme » : coup sourd, la caméra encaisse' },
  { id: 's03_recul', image: HOMME + 3, son: 'corde_grince', gain_db: -12, note: 'le technicien lâche et recule, la corde grince encore' },
].sort((a, b) => a.image - b.image);

/** Temps forts du chapitre (images globales). */
export const REPERES_C1 = { tampon1976: TAMPON + TAMPON_CLAQUE, projecteurs: PROJ_ON, tire: TIRE, detache: DETACHE, visage: VISAGE, homme: HOMME, technicien: T };
