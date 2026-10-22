import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage, Look } from '../../../kit/Stage';
import { VoxelWorld } from '../../../kit/World';
import { Cam, project, V3 } from '../../../kit/camera';
import { mixCouleur } from '../../../kit/saisons';
import { E } from '../../../../anim/motion';
import { LOOK } from '../../../castor/look';
import { EAU_CIEL } from '../c1/camera';
import { SX, SZ, TINT } from '../../../castor/monde';
import { BARRAGE_LAT, BARRAGE_LON, Etoiles, GLOBE_R, Globe, latLonVersMonde, normaleGlobe, rotationPourVoir } from '../../../geo/Globe';
import { Repere } from '../../../geo/Repere';
import { LOOK_ESPACE } from '../../../geo/looks';
import { Interrogation, SAFE, BANDE_SOUS_TITRES, clamp } from '../../habillage/ui';
import { H, W } from '../../timing';
import { camFinC1, orbit } from '../c1/camera';
import { getMondeC1 } from '../c1/monde';
import { FONDU_DEBUT, FONDU_FIN, INTERRO_DEBUT, INTERRO_FIN, REPERE_DEBUT, S04_DEBUT, S04_FIN } from './minutage';

// S04 — « Et pourtant, personne ne le connaissait. »
// La caméra continue la montée de fin de C1 (vue de dessus du monde du test) en tournant d'un quart de tour
// (le nord passe en haut de l'image) ; le monde rapetisse, un masque circulaire se referme sur le barrage
// et le dissout dans la Terre en blocs, vue d'abord au ras des nuages puis entière sur fond étoilé.
// Les deux « zooms » suivent la même courbe de montée (le globe en racine carrée : le monde devient « un pixel »
// de la Terre), le quart de tour ne commence qu'une fois le masque posé (les bords du monde ne se voient jamais).

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const prog = (f: number, a: number, b: number) => clamp01((f - a) / (b - a));
const RAD = Math.PI / 180;

// ——— Courbe commune de la montée ———
/** Fin de la montée (après, la caméra dérive à peine). */
const MONTEE_FIN = S04_FIN - 4;
/**
 * Progression 0..1 de la montée : vitesse qui démarre de 0 (C1 s'arrête en douceur), culmine vite,
 * puis décroît linéairement jusqu'à 0 (profil « out-quad » au démarrage adouci). Intégrée une fois.
 */
const MONTEE: number[] = (() => {
  const n = 400, a = 0.07;
  const v = (t: number) => Math.min(t / a, 1) * (1 - t);
  const acc = [0];
  for (let i = 1; i <= n; i++) acc.push(acc[i - 1] + v((i - 0.5) / n));
  return acc.map((s) => s / acc[n]);
})();
const montee = (f: number) => {
  const t = prog(f, S04_DEBUT, MONTEE_FIN) * (MONTEE.length - 1);
  const i = Math.min(MONTEE.length - 2, Math.floor(t));
  return lerp(MONTEE[i], MONTEE[i + 1], t - i);
};

// ——— Monde du test, vu de dessus ———
/** Altitude du monde quand le masque s'est refermé : le barrage n'est plus qu'un trait. */
const H_FONDU = 3000;
// cadre de départ = dernière image de C1 (calculé à la demande : il dépend du monde, construit tard)
let depart: { cam: Cam; h0: number; k: number } | null = null;
function departC1() {
  if (depart) return depart;
  const cam = camFinC1();
  const h0 = Math.hypot(cam.pos[0] - cam.target[0], cam.pos[1] - cam.target[1], cam.pos[2] - cam.target[2]);
  // log(altitude monde) = log h0 + k · montee(f), calé pour atteindre H_FONDU à la fin du fondu
  depart = { cam, h0, k: Math.log(H_FONDU / h0) / montee(FONDU_FIN) };
  return depart;
}
const hMonde = (f: number) => {
  const { h0, k } = departC1();
  return h0 * Math.exp(k * montee(f));
};

function camMonde(f: number): Cam {
  const h = hMonde(f);
  // quart de tour : haut de l'image = +X (fin de C1) → −Z (le nord, comme le globe et l'écran de 2007)
  const az = lerp(90, 180, E.inOut(prog(f, FONDU_DEBUT, FONDU_FIN)));
  const { cam } = departC1();
  return orbit(cam.target, h, az, -90, cam.fov, { bokeh: 0, roll: 0 });
}

function lookMonde(f: number): Look {
  const h = hMonde(f);
  // voile d'altitude : chaud au départ (lumière de C1), bleu atmosphérique en montant
  const voile = 0.12 + 0.5 * E.in(prog(f, S04_DEBUT, FONDU_FIN));
  return {
    ...LOOK,
    fog: mixCouleur(LOOK.fog, '#9dbbe0', E.inOut(prog(f, S04_DEBUT, FONDU_FIN))),
    fogNear: h * (1 - voile),
    fogFar: h * (1 - voile) + h,
    // même eau que la fin de C1 (pas de saut de couleur du lac à la coupe)
    eau: EAU_CIEL,
  };
}

/** Rayon (px) d'un cercle centré sur la cible qui reste DANS le monde (le masque se referme dessous). */
function rayonBordMonde(f: number): number {
  const h = hMonde(f);
  const { cam } = departC1();
  const demiHaut = h * Math.tan((cam.fov / 2) * RAD); // demi-hauteur visible (blocs)
  const [tx, , tz] = cam.target;
  const marge = Math.min(tx, SX - tx, tz, SZ - tz) - 4; // distance au bord du monde le plus proche
  return (marge / demiHaut) * (H / 2);
}

// ——— Globe ———
/** Vitesse de rotation de la Terre (radians / image) : lente, mais visible en 2 s. */
const OMEGA = 0.0042;
const rotGlobe = (f: number) => rotationPourVoir(BARRAGE_LON) + OMEGA * (f - S04_DEBUT);
/**
 * Altitude du globe : pendant le fondu elle suit la montée du monde, mais en racine carrée (le monde, bien
 * plus petit qu'un bloc du globe, rapetisse plus vite que lui : il devient « un pixel » de la Terre),
 * puis elle rejoint en douceur la vue de la Terre entière.
 */
const ALT_DEPART = 34;
const ALT_FIN = 285;
function altGlobe(f: number): number {
  const suit = (g: number) => ALT_DEPART * Math.sqrt(hMonde(g) / hMonde(S04_DEBUT));
  if (f <= FONDU_FIN) return suit(f);
  return Math.exp(lerp(Math.log(suit(FONDU_FIN)), Math.log(ALT_FIN), E.out(prog(f, FONDU_FIN, MONTEE_FIN))));
}
/** Instant à partir duquel la caméra ne suit plus le barrage (la Terre tourne sous elle). */
const DECROCHE = FONDU_FIN + 4;

function camGlobe(f: number): Cam {
  const alt = Math.max(6, altGlobe(f));
  const rot = rotGlobe(f);
  // longitude « monde » de la caméra : collée au barrage, puis figée (la Terre défile dessous)
  const lonBarrage = BARRAGE_LON + rot / RAD;
  const lonFige = BARRAGE_LON + rotGlobe(DECROCHE) / RAD;
  const u = E.inOut(prog(f, FONDU_FIN - 6, MONTEE_FIN));
  const lonCam = f < DECROCHE ? lonBarrage : lonFige + (lonBarrage - lonFige) * 0.15;
  const latCam = lerp(BARRAGE_LAT, 37, u);
  // repère du globe : latLonVersMonde(lat, lon, 0) = position pour une longitude déjà « monde »
  const pos = latLonVersMonde(latCam, lonCam, 0, alt);
  const surface = latLonVersMonde(BARRAGE_LAT, BARRAGE_LON, rot, 0.5);
  const target = lerp3(surface, [0, 9, 0], u);
  const la = latCam * RAD, lo = lonCam * RAD;
  const nord: V3 = [-Math.sin(la) * Math.sin(lo), Math.cos(la), -Math.sin(la) * Math.cos(lo)];
  return { pos, target, fov: 34, up: nord, bokeh: 0 };
}

const Monde: React.FC<{ f: number }> = ({ f }) => {
  const monde = getMondeC1();
  const cam = camMonde(f);
  const r1 = lerp(1400, rayonBordMonde(f), E.out(prog(f, S04_DEBUT, S04_DEBUT + 4)));
  const r0 = r1 * lerp(0.92, 0.35, prog(f, FONDU_DEBUT, FONDU_FIN));
  const masque = `radial-gradient(circle at ${W / 2}px ${H / 2}px, #000 ${Math.max(0, r0)}px, transparent ${Math.max(1, r1)}px)`;
  const opacite = 1 - E.in(prog(f, FONDU_FIN - 6, FONDU_FIN));
  return (
    <AbsoluteFill style={{ opacity: opacite, WebkitMaskImage: masque, maskImage: masque }}>
      <Stage width={W} height={H} cam={cam} look={lookMonde(f)} frame={f}>
        <VoxelWorld grid={monde.grid} tint={TINT} />
      </Stage>
    </AbsoluteFill>
  );
};

/** Position écran de l'épingle (pour le « ? »). */
export function repereEcran(f: number): { x: number; y: number } {
  const cam = camGlobe(f);
  const rot = rotGlobe(f);
  const p = project(cam, latLonVersMonde(BARRAGE_LAT, BARRAGE_LON, rot, 1.2 + 3.2 * TAILLE_REPERE), W, H);
  return { x: p.x, y: p.y };
}
const TAILLE_REPERE = 1.6;

const Terre: React.FC<{ f: number }> = ({ f }) => {
  const cam = camGlobe(f);
  const rot = rotGlobe(f);
  const at = latLonVersMonde(BARRAGE_LAT, BARRAGE_LON, rot, 1.2);
  // nuages un peu plus discrets au ras du sol (le barrage reste lisible sous la couche)
  const nuages = lerp(0.55, 1, E.inOut(prog(altGlobe(f), 20, 90)));
  return (
    <Stage width={W} height={H} cam={cam} look={LOOK_ESPACE} shadowCenter={[0, 0, 0]} shadowSize={GLOBE_R + 20} frame={f}>
      <Etoiles f={f} centre={cam.pos} />
      <Globe f={f} rotation={rot} nuages={nuages} />
      <Repere at={at} f={f} normale={normaleGlobe(BARRAGE_LAT, BARRAGE_LON, rot)} taille={TAILLE_REPERE} debut={REPERE_DEBUT} />
    </Stage>
  );
};

/** S04 complet (f = image GLOBALE, de S04_DEBUT à S04_FIN). */
export const PlanTerre: React.FC<{ f: number }> = ({ f }) => {
  const pin = repereEcran(f);
  // le « ? » flotte en haut à droite de l'épingle, hors de la bande des sous-titres et des marges
  const qx = clamp(pin.x + 190, SAFE.gauche + 120, W - SAFE.droite - 90);
  const qy = clamp(pin.y - 210, SAFE.haut + 260, BANDE_SOUS_TITRES.haut - 140);
  return (
    <AbsoluteFill style={{ background: '#02030a' }}>
      <Terre f={f} />
      {f < FONDU_FIN ? <Monde f={f} /> : null}
      <Interrogation f={f} x={qx} y={qy} debut={INTERRO_DEBUT} fin={INTERRO_FIN} />
    </AbsoluteFill>
  );
};

/** Caméras exportées (contrôle, raccords) : globe à l'image f, monde à l'image f. */
export const camS04 = { monde: camMonde, globe: camGlobe };
