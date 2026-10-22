import React from 'react';
import { AbsoluteFill } from 'remotion';
import * as THREE from 'three';
import { Stage } from '../../../kit/Stage';
import type { Look } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { mixCam, shake } from '../../../kit/camera';
import { E, bump, kf, wobble } from '../../../../anim/motion';
import { Humain, poseSequence } from '../../../persos/Humain';
import type { Etape, ExprHumain, BoucheHumain } from '../../../persos/Humain';
import { APPLAUDIT, Wombat } from '../../../persos/Wombat';
import { Boites, construireBoites, construireNappes, matRais, memo, texHalo } from '../../../parachute/decors/interieurs/outils';
import type { Boite } from '../../../parachute/decors/interieurs/outils';
import { LOOK_TABLE } from '../../../parachute/decors/TableStudio';
import { Cubes } from '../../../pyramide/objets';
import type { Cube as Pave } from '../../../pyramide/objets';
import { REPERES_TROPHEE, Trophee } from '../../objets/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { CAM_ESSAI, lerp, mainHumain, sat, tir, tourner } from './commun';

// S10 — LE PRIX. Une petite salle de remise de prix : estrade de bois, rideau bordeaux, projecteur chaud, deux rangs
// de fauteuils en amorce. La chercheuse tient le trophée au cube ; sur « prix » elle le BRANDIT (ding, éclair,
// confettis en petits blocs) ; sur « rire » elle rit de bon cœur ; sur « puis… réfléchir » elle le serre contre elle,
// main au menton, les yeux au plafond. Au premier rang, de trois quarts, le wombat assis applaudit.

const S = SHOTS.S10;

// ——— les instants (images GLOBALES) ———
export const PRIX = motDe('L10', 'prix');
export const RIRE = motDe('L10', 'rire');
const PUIS = motDe('L10', 'puis');
export const REFLECHIR = motDe('L10', 'réfléchir');
/** elle se fige et porte la main au menton : en place sur « réfléchir » */
export const PENSE = PUIS - 3;
/** les éclairs des appareils photo après le grand éclair du trophée */
export const ECLAIRS = [PRIX + 11, PRIX + 21];

// ——— la salle (repère : milieu du bord avant de l'estrade au sol = origine ; la caméra est dans la salle, côté +Z) ———
const Y_ESTRADE = 0.5;
const Z_RIDEAU = -2.9;
const BORDEAUX = ['#4a1220', '#3e0e1a', '#541626', '#360b16'];
const VELOURS = ['#a8323c', '#98283a', '#b43a44'];
const RANG_1 = 1.75, RANG_2 = 4.0;

const lotSalle = memo(() => {
  const B: Boite[] = [];
  // sol de la salle : moquette sombre mais colorée
  B.push({ at: [0, -0.1, 4], size: [16, 0.2, 18], c: '#4a2a3a', grain: 'uni', ecart: 0 });
  // estrade : lames de bois, nez de scène clair, plinthe
  for (let i = 0; i < 12; i++) B.push({ at: [-4.4 + i * 0.8, Y_ESTRADE - 0.04, -1.5], size: [0.78, 0.08, 3.0], c: ['#b98450', '#ad7946', '#c28e5a', '#a87444'][i % 4], fil: 2 });
  B.push({ at: [0, Y_ESTRADE - 0.03, 0.04], size: [9.6, 0.1, 0.16], c: '#e0b070', fil: 0, ecart: 0.02 });
  B.push({ at: [0, (Y_ESTRADE - 0.08) / 2, -1.5], size: [9.5, Y_ESTRADE - 0.08, 2.96], c: '#6e4a30', fil: 0, ecart: 0.03 });
  // petits feux de rampe au nez de scène
  for (let i = -4; i <= 4; i++) B.push({ at: [i * 0.95, Y_ESTRADE + 0.05, -0.02], size: [0.16, 0.1, 0.12], c: '#3a2c2a', grain: 'uni', ecart: 0 });
  // rideau : plis (un pavé sur deux en retrait), frange dorée en bas, lambrequin en haut
  for (let i = -13; i <= 13; i++) {
    const retrait = i % 2 === 0 ? 0 : 0.14;
    B.push({ at: [i * 0.4, Y_ESTRADE + 3.6, Z_RIDEAU - retrait], size: [0.4, 7.2, 0.3], c: BORDEAUX[(i + 40) % BORDEAUX.length], grain: 'uni', ecart: 0.05, pied: 0.9 });
  }
  B.push({ at: [0, Y_ESTRADE + 0.06, Z_RIDEAU + 0.2], size: [10.8, 0.12, 0.08], c: '#e8b84a', grain: 'uni', ecart: 0 });
  // murs de côté (hors champ le plus souvent) : boiserie sombre
  for (const sx of [-1, 1]) B.push({ at: [sx * 5.6, 3, 1.5], size: [0.4, 6.4, 12], c: '#4a3040', grain: 'uni', ecart: 0.02 });
  // pupitre du présentateur, à gauche de la scène, avec un petit cube doré en façade
  B.push({ at: [-1.75, Y_ESTRADE + 0.5, -1.1], size: [0.62, 1.0, 0.44], c: '#8a5a36', fil: 1 });
  B.push({ at: [-1.75, Y_ESTRADE + 1.03, -1.06], size: [0.74, 0.07, 0.56], c: '#a56c40', fil: 0, rot: [14, 0, 0] });
  B.push({ at: [-1.75, Y_ESTRADE + 0.6, -0.87], size: [0.2, 0.2, 0.03], c: '#f0c050', grain: 'uni', ecart: 0 });
  // premier rang : des poufs de velours (le wombat est assis sur l'un d'eux)
  for (let i = -3; i <= 3; i++) {
    B.push({ at: [i * 0.86 - 0.56, 0.15, RANG_1], size: [0.7, 0.3, 0.66], c: VELOURS[(i + 6) % 3], grain: 'uni', ecart: 0.03 });
    B.push({ at: [i * 0.86 - 0.56, 0.31, RANG_1], size: [0.74, 0.05, 0.7], c: '#e2b24c', grain: 'uni', ecart: 0 });
  }
  // deuxième et troisième rangs : fauteuils vus de dos (dossier de velours, liseré doré, accoudoirs de bois)
  const fauteuil = (x: number, z: number, h: number, i: number) => {
    B.push({ at: [x, h / 2, z], size: [0.66, h, 0.14], c: VELOURS[(i + 9) % 3], grain: 'uni', ecart: 0.04, pied: 0.92 });
    B.push({ at: [x, h + 0.025, z], size: [0.7, 0.05, 0.18], c: '#e2b24c', grain: 'uni', ecart: 0 });
    B.push({ at: [x, 0.15, z - 0.32], size: [0.62, 0.3, 0.52], c: VELOURS[(i + 10) % 3], grain: 'uni', ecart: 0.03 });
    B.push({ at: [x + 0.4, 0.24, z - 0.26], size: [0.07, 0.48, 0.6], c: '#7a5032', fil: 2 });
  };
  for (let i = -4; i <= 4; i++) fauteuil(i * 0.8 + 0.12, RANG_2, 0.5, i);
  return construireBoites(B);
});

/** Look de la salle : pénombre chaude, le soleil du kit fait le projecteur (il vient de la salle, en haut à gauche). */
const LOOK_SALLE: Look = {
  ...LOOK_TABLE,
  sunDir: [-0.42, 0.74, 0.62],
  sunColor: '#ffe0b4',
  sunIntensity: 2.7,
  skyLight: '#c0b4e6',
  groundLight: '#7a4a4a',
  hemiIntensity: 0.6,
  horizon: '#2a1420',
  zenith: '#150a14',
  fog: '#2a1420',
  fogNear: 26,
  fogFar: 80,
  exposure: 1.04,
  bloom: 0.5,
  vignette: 0.46,
  saturation: 0.12,
  contrast: 0.06,
};

// ——— la chercheuse ———
const ELLE: V3 = [0.2, Y_ESTRADE, -0.85];
const ELLE_LACET = -4;
const ECHELLE_TROPHEE = 1.3;
const lP = (f: number) => f - S.from;
const L_DING = PRIX - S.from;
const L_PENSE = PENSE - S.from;
/** tenue 'chercheur' (la plus proche d'une chercheuse de laboratoire) : au repos, puis « idee » (bond, bras levé), puis « idee » sans déclic (main au menton) */
const SUITE: Etape[] = [
  { de: 0, action: 'idle' },
  { de: L_DING - 7, action: 'idee', cote: 1, cles: { ding: 7 }, tourne: 6, fondu: 6, effets: false },
  { de: L_PENSE, action: 'idee', cote: -1, cles: { ding: 100000 }, fondu: 9, effets: false },
];
/** secousses du rire : 0 hors du rire */
const rire = (f: number) => sat((f - RIRE + 2) / 4) * sat((PENSE - f) / 5);
const elleAt = (f: number): V3 => {
  // avant le prix : elle trépigne d'impatience ; pendant le rire : elle tressaute
  const trepigne = sat((PRIX - 9 - f) / 6) * Math.abs(Math.sin((f - S.from) * 0.33)) * 0.035;
  return [ELLE[0], ELLE[1] + trepigne + 0.05 * rire(f) * Math.abs(Math.sin((f - RIRE) * 0.62)), ELLE[2]];
};
/** le trophée : dans sa main gauche (+X), où qu'elle aille */
function tropheeDe(f: number): { position: V3; rotation: V3 } {
  const l = lP(f);
  const place = { at: elleAt(f), yaw: ELLE_LACET };
  const main = mainHumain(poseSequence(SUITE, l, 'chercheuse').pose, 0, place);
  // 0 = tenu le long du corps, 1 = brandi, puis 2 = serré contre elle
  const leve = kf(f, [[PRIX - 3, 0], [PRIX + 3, 1, E.out]]);
  const serre = kf(f, [[PENSE, 0], [PENSE + 9, 1, E.inOut]]);
  const roulis = lerp(lerp(-9, -14, leve), -10, serre) + wobble(f, PRIX + 3, 9, 3.2, 6) + 3 * rire(f) * Math.sin((f - RIRE) * 0.62);
  const tangage = lerp(lerp(0, -6, leve), 3, serre);
  const rotation: V3 = [tangage, ELLE_LACET + lerp(lerp(-20, 8, leve), -16, serre), roulis];
  // la main tient la tige ; le long du corps on l'écarte un peu de la cuisse
  const prise = tourner([REPERES_TROPHEE.prise[0], REPERES_TROPHEE.prise[1] * ECHELLE_TROPHEE, REPERES_TROPHEE.prise[2]], rotation);
  const ecart = lerp(0.13, 0, leve), avant = lerp(0.12, 0.02, leve);
  const tenu: V3 = [main[0] - prise[0] + ecart, main[1] - prise[1] + lerp(0.2, 0.06, leve), main[2] - prise[2] + avant];
  // serré contre elle : calé au creux du bras replié, sur sa hanche gauche (le cube à hauteur d'épaule, hors du visage)
  const a = (ELLE_LACET * Math.PI) / 180, e = elleAt(f);
  const cale: V3 = [e[0] + CALE[0] * Math.cos(a) + CALE[2] * Math.sin(a), e[1] + CALE[1] + 0.012 * Math.sin(f * 0.21), e[2] - CALE[0] * Math.sin(a) + CALE[2] * Math.cos(a)];
  return { position: [lerp(tenu[0], cale[0], serre), lerp(tenu[1], cale[1], serre) + 0.1 * Math.sin(Math.PI * serre), lerp(tenu[2], cale[2], serre)], rotation };
}
/** où elle cale le trophée pour réfléchir (son repère : +X = sa gauche) */
const CALE: V3 = [0.4, 0.5, 0.2];

// ——— le wombat, au premier rang, de trois quarts ———
const WOMBAT: V3 = [-0.56, 0.335, RANG_1];
const WOMBAT_LACET = 138;

// ——— la caméra ———
const CAM_0: Cam = { pos: [0.4, 1.55, 11.4], target: [0.06, 1.22, -0.85], fov: 25.5, bokeh: 0.7, focus: 12 };
const CAM_1: Cam = { pos: [0.3, 1.5, 10.4], target: [0.06, 1.25, -0.85], fov: 23, bokeh: 0.7, focus: 11.2 };
const CAM_2: Cam = { pos: [0.2, 1.48, 9.9], target: [0.08, 1.28, -0.85], fov: 22.4, bokeh: 0.8, focus: 10.8 };
export const camS10 = (f: number): Cam => {
  const k = kf(f, [[S.from, 0], [PRIX + 2, 1, E.out]]);
  const k2 = kf(f, [[PRIX + 2, 0], [S.to + 10, 1, E.inOut]]);
  return shake(mixCam(mixCam(CAM_0, CAM_1, k), CAM_2, k2), f, PRIX, 0.035, 9, 8);
};

// ——— confettis en petits blocs : deux canons (gauche et droite de la scène), puis ils retombent en voltigeant ———
const TEINTES = ['#ffd04a', '#f6f1e2', '#ef5a5a', '#5ab4f0', '#6fcf6a', '#f59ad0', '#ffb347'];
const N_CONFETTIS = 110;
function confettis(f: number): Pave[] {
  const t = (f - PRIX) / 30;
  if (t < 0) return [];
  const out: Pave[] = [];
  for (let i = 0; i < N_CONFETTIS; i++) {
    const cote = i % 2 ? 1 : -1;
    const retard = tir(i, 1) * 0.28;
    const tt = t - retard;
    if (tt < 0) continue;
    // départ : les coulisses, à hauteur d'épaule ; envol en gerbe vers le centre et vers le haut, freiné par l'air
    const vx = -cote * (1.2 + 3.2 * tir(i, 2)), vy = 4.6 + 3.4 * tir(i, 3), vz = (tir(i, 4) - 0.35) * 2.4;
    const k = 2.2, d = (1 - Math.exp(-k * tt)) / k;
    const chute = 0.95 + 0.5 * tir(i, 5); // vitesse de chute limite (ils voltigent)
    const x = cote * 2.5 + vx * d + 0.16 * Math.sin(tt * (3 + 3 * tir(i, 6)) + i);
    const y = Y_ESTRADE + 1.1 + vy * d - chute * Math.max(0, tt - 0.25) - 0.12 * tt * tt;
    const z = -1.2 + vz * d + 0.12 * Math.cos(tt * (2.5 + 2 * tir(i, 7)) + i);
    const sol = z > 0.05 ? 0 : Y_ESTRADE;
    const pose = y <= sol + 0.02;
    const s = 0.05 + 0.045 * tir(i, 8);
    out.push({
      p: [x, pose ? sol + 0.012 : y, z],
      t: [s, pose ? 0.02 : s * 0.35, s],
      r: pose ? [0, i * 40, 0] : [tt * (260 + 300 * tir(i, 9)) + i * 30, i * 47, tt * (200 + 240 * tir(i, 10))],
      couleur: TEINTES[i % TEINTES.length],
    });
  }
  return out;
}

// ——— le faisceau du projecteur et la flaque de lumière sur le rideau ———
const VERS_FAISCEAU: V3 = (() => {
  const v = new THREE.Vector3(ELLE[0] + 2.6, Y_ESTRADE - 6.4, ELLE[2] - 2.2).normalize();
  return [v.x, v.y, v.z];
})();
const faisceau = memo(() => {
  const o: V3 = [ELLE[0] - 2.6, Y_ESTRADE + 6.4, ELLE[2] + 2.2];
  const n = 5;
  return construireNappes(
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI;
      return { a: [o[0] - 0.22 * Math.cos(a), o[1], o[2] - 0.22 * Math.sin(a)] as V3, b: [o[0] + 0.22 * Math.cos(a), o[1], o[2] + 0.22 * Math.sin(a)] as V3, force: 0.5 };
    }),
    VERS_FAISCEAU,
    Y_ESTRADE,
    9,
  );
});
const matFlaque = memo(() => new THREE.MeshBasicMaterial({ map: texHalo('rgba(255,214,150,0.62)', 'rgba(255,170,110,0.2)', 'rgba(255,150,100,0)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }));

/** force d'un éclair (0…1) à l'image f */
const eclair = (f: number, a: number, duree = 5) => (f < a || f > a + duree ? 0 : 1 - (f - a) / duree);

// ——— les spectateurs du deuxième rang (de dos, en amorce) : une tête, des épaules, deux mains qui applaudissent ———
const PUBLIC: { x: number; z: number; cheveux: string; habit: string; phase: number; h: number }[] = [{ x: 1.02, z: RANG_2 - 0.3, cheveux: '#5a3a26', habit: '#3d5a80', phase: 0, h: 0.6 }];
const PEAU = '#e6b48d';
function spectateurs(f: number): Pave[] {
  const out: Pave[] = [];
  // ils applaudissent du prix jusqu'à « puis », puis se penchent, attentifs
  const ardeur = kf(f, [[S.from, 0.55], [PRIX, 1], [PENSE - 4, 1], [PENSE + 8, 0]]);
  PUBLIC.forEach((q) => {
    const t = f + q.phase * 2;
    const saut = 0.03 * ardeur * Math.abs(Math.sin(t * 0.45));
    const clap = Math.abs(Math.sin((t * Math.PI) / 6));
    const yT = 1.06 * q.h + saut;
    const tourne = 6 * Math.sin(t / 17);
    out.push({ p: [q.x, 0.62 * q.h + saut, q.z], t: [0.5, 0.42, 0.26], couleur: q.habit });
    // nuque, oreilles, cheveux (calotte + arrière) : de dos, on lit une tête
    out.push({ p: [q.x, yT - 0.05, q.z + 0.005], t: [0.3, 0.26, 0.3], r: [0, tourne, 0], couleur: PEAU });
    for (const sx of [-1, 1]) out.push({ p: [q.x + sx * 0.165, yT - 0.03, q.z - 0.02], t: [0.04, 0.09, 0.07], r: [0, tourne, 0], couleur: PEAU });
    out.push({ p: [q.x, yT + 0.06, q.z + 0.03], t: [0.32, 0.2, 0.3], r: [0, tourne, 0], couleur: q.cheveux });
    out.push({ p: [q.x, yT + 0.1, q.z - 0.02], t: [0.33, 0.1, 0.33], r: [0, tourne, 0], couleur: q.cheveux });
    if (ardeur > 0.05) {
      for (const sx of [-1, 1]) out.push({ p: [q.x + sx * (0.05 + 0.08 * clap), 1.42 * q.h + saut + 0.02 * ardeur, q.z - 0.2], t: [0.09, 0.12, 0.08], r: [0, 0, sx * -12], couleur: PEAU });
    }
  });
  return out;
}

export const PlanS10: React.FC<{ f: number }> = ({ f }) => {
  const cam = CAM_ESSAI ?? camS10(f);
  const l = lP(f);
  const tr = tropheeDe(f);
  const grand = eclair(f, PRIX, 5);
  const petits = Math.max(...ECLAIRS.map((a) => eclair(f, a, 4)));
  const r = rire(f);
  // visage : émerveillée devant son trophée, puis le rire à gorge déployée ; la brique fait le reste (idée, réflexion)
  let expr: ExprHumain | undefined, bouche: BoucheHumain | undefined, regard: [number, number] | undefined;
  if (f < PRIX - 7) {
    expr = 'emerveille';
    bouche = Math.floor(l / 9) % 3 === 2 ? 'ouvert' : 'grandSourire';
    regard = l < 16 ? [0.75, -0.7] : l < 26 ? [0, 0] : [0.75, -0.7];
  } else if (r > 0.5) {
    expr = 'content';
    bouche = Math.floor((f - RIRE) / 3) % 2 ? 'grandSourire' : 'ouvert';
    regard = [0, 0.35];
  }
  // le wombat : déjà assis à la coupe ; il redouble sur « prix », s'arrête net quand elle se met à réfléchir (une oreille…)
  const lw = l + APPLAUDIT.assis + 6;
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={LOOK_SALLE} frame={f} shadowSize={9} shadowCenter={[0, 0.5, 0.4]}>
        <Boites lot={lotSalle()} />
        {/* la flaque du projecteur sur le rideau, derrière elle, et le faisceau */}
        <mesh position={[ELLE[0] + 0.2, Y_ESTRADE + 1.7, Z_RIDEAU + 0.32]} material={matFlaque()} renderOrder={2}>
          <planeGeometry args={[6.4, 6.4]} />
        </mesh>
        <mesh geometry={faisceau()} material={matRais('#ffd9a0', 0.16 + 0.05 * Math.sin(f / 7))} renderOrder={3} />
        {/* appoints : un contre-jour chaud sur elle, une lampe douce sur le wombat et les fauteuils */}
        <pointLight position={[ELLE[0] + 1.6, Y_ESTRADE + 3.0, ELLE[2] - 1.2]} color="#ffb070" intensity={9} distance={7} decay={1.4} />
        <pointLight position={[-0.4, 1.7, 3.6]} color="#ffd9b0" intensity={7} distance={7} decay={1.3} />
        <pointLight position={[1.6, 1.9, 6.6]} color="#ffc9a0" intensity={8} distance={7} decay={1.3} />
        {/* les éclairs : le grand (trophée), puis les appareils photo de la salle */}
        {grand > 0 ? <pointLight position={[ELLE[0] + 0.5, Y_ESTRADE + 2.4, ELLE[2] + 1.6]} color="#fff6dc" intensity={22 * grand} distance={9} decay={1.2} /> : null}
        {petits > 0 ? <pointLight position={[1.4, 1.6, 3.4]} color="#f4f8ff" intensity={14 * petits} distance={10} decay={1.1} /> : null}
        <Humain f={l} sequence={SUITE} tenue="chercheur" graine="chercheuse" at={elleAt(f)} yaw={ELLE_LACET} expr={expr} bouche={bouche} regard={regard} />
        <Trophee position={tr.position} rotation={tr.rotation} f={f} echelle={ECHELLE_TROPHEE} eclat={f < PRIX ? 0.5 : 1} />
        <Wombat f={lw} action="applaudit" at={WOMBAT} yaw={WOMBAT_LACET} graine="wombat" regard={[-0.75, 0.5]} taille={1.08} />
        <Cubes cubes={spectateurs(f)} />
        <Cubes cubes={confettis(f)} lueur={0.25} />
      </Stage>
      {/* l'éclair blanc du trophée (calque 2D, très bref) */}
      {grand > 0 || petits > 0 ? <AbsoluteFill style={{ background: '#fff8e6', opacity: Math.min(0.6, 0.6 * grand * grand * grand + 0.22 * petits * petits) }} /> : null}
    </AbsoluteFill>
  );
};

void bump;
