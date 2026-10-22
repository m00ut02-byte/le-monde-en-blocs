import React from 'react';
import * as THREE from 'three';
import { random } from 'remotion';
import type { V3 } from '../../kit/camera';
import { Box, Joint } from '../../kit/rig';

// Éclair de téléportation (vidéo 16, S01). Fonction PURE de `t` (0 … 1, environ 1 s à l'écran : passer t = l / 30).
// Pivot = le sol (y = 0) au point d'arrivée du voyageur. Tout l'effet est additif (lumière), rien de coplanaire :
// l'anneau lumineux flotte à +3 cm et +5 cm au-dessus du sol, les fougères soufflées sont des frondes en volume.
//   0 → 0,18  charge : un anneau bleuté se dessine au sol, des étincelles convergent, un filet de lumière monte
//   0,22      PIC (TELEPORT_PIC) : colonne de lumière pleine, éclair (lumière ponctuelle forte) — le voyageur apparaît là
//   0,22 → 0,6 onde de choc au sol qui s'élargit, étincelles projetées, les fougères alentour se couchent puis se relèvent
//   → 1       tout retombe ; quelques braises bleues finissent de tomber

/** Instant du pic (fraction de t) : faire apparaître le voyageur (`arrivee`) à ce moment, sous la lumière. */
export const TELEPORT_PIC = 0.22;
/** Rayon (m) jusqu'où l'onde de choc couche les fougères ; à reprendre pour les fougères du décor. */
export const TELEPORT_RAYON = 3.2;

const sm = (a: number, b: number, x: number) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
/** Intensité de l'éclair (0 … 1) : pour un flash d'écran ou un son synchrone. */
export function eclatTeleport(t: number): number {
  return Math.max(0, Math.min(1, sm(0.1, TELEPORT_PIC, t) * (1 - sm(TELEPORT_PIC, 0.5, t))));
}
/** Couchage des fougères (0 … 1, avec un léger rebond) à `dist` mètres du centre : l'onde arrive plus tard au loin. */
export function soufflePlante(t: number, dist = 1.5): number {
  const t0 = TELEPORT_PIC + 0.04 * dist;
  if (t < t0) return 0;
  const u = (t - t0) / 0.5;
  const att = Math.max(0, 1 - dist / (TELEPORT_RAYON * 1.4));
  return att * Math.max(-0.25, Math.exp(-4 * u) * Math.cos(7 * u) * Math.min(1, u * 12));
}

const matLum = (c: string, o: number) => (
  <meshBasicMaterial color={c} transparent opacity={Math.max(0, Math.min(1, o))} depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending} />
);
const Lum: React.FC<{ size: V3; at?: V3; c: string; o: number }> = ({ size, at = [0, 0, 0], c, o }) =>
  o <= 0.003 ? null : (
    <mesh position={at}>
      <boxGeometry args={size} />
      {matLum(c, o)}
    </mesh>
  );

const VERTS = ['#4f7d2c', '#5e8f35', '#436f25', '#6d9a3c'];
/** Une touffe de fougère (5 frondes) qui se couche vers l'extérieur. */
const Touffe: React.FC<{ at: V3; ang: number; couche: number; graine: string; taille: number }> = ({ at, ang, couche, graine, taille }) => (
  <Joint at={at} rot={[0, (ang * 180) / Math.PI, 0]}>
    {[0, 1, 2, 3, 4].map((i) => {
      const r = (k: number) => random(`${graine}${i}${k}`);
      const lac = -70 + i * 35 + (r(1) - 0.5) * 16;
      const l = taille * (0.45 + 0.25 * r(2));
      // repos : fronde dressée à 35-55° ; soufflée : vers l'extérieur (+Z local), presque à plat
      const elev = (35 + 20 * r(3)) * (1 - Math.min(1, couche) * (0.85 + 0.1 * r(4)) * (Math.cos((lac * Math.PI) / 180) * 0.5 + 0.5));
      return (
        <Joint key={i} rot={[0, lac, 0]}>
          <Joint rot={[-elev, 0, 0]}>
            <Box size={[0.07, 0.025, l]} at={[0, 0, l / 2]} color={VERTS[i % 4]} />
            {[0.25, 0.5, 0.75].map((k, j) => (
              <Box key={j} size={[0.2 * (1.1 - k), 0.018, 0.06]} at={[0, 0.012 + 0.004 * j, l * k]} color={VERTS[(i + j + 1) % 4]} />
            ))}
          </Joint>
        </Joint>
      );
    })}
  </Joint>
);

export const Teleport: React.FC<{
  /** avancement 0 … 1 */
  t: number;
  at?: V3;
  /** dessine ses propres touffes de fougères soufflées autour (défaut : oui) ; false si le décor fournit les siennes */
  fougeres?: boolean;
  /** lumière ponctuelle de l'éclair (défaut : oui) */
  lumiere?: boolean;
  graine?: string;
}> = ({ t, at = [0, 0, 0], fougeres = true, lumiere = true, graine = 'tp' }) => {
  const charge = sm(0, 0.18, t) * (1 - sm(0.3, 0.45, t));
  const eclat = eclatTeleport(t);
  const colonne = sm(0.12, TELEPORT_PIC, t) * (1 - sm(0.3, 0.62, t));
  const filet = sm(0.02, 0.15, t) * (1 - sm(TELEPORT_PIC, 0.3, t));
  const largeur = 0.3 + 0.9 * colonne * (1 - 0.6 * sm(0.3, 0.6, t));
  const H = 16;
  const choc = sm(TELEPORT_PIC, 0.62, t);
  const rChoc = 0.6 + (TELEPORT_RAYON + 0.8) * Math.sqrt(choc);
  const oChoc = choc > 0 ? 0.8 * (1 - choc) : 0;
  const rAnneau = 0.85 - 0.25 * charge + 0.2 * eclat;
  const nAnneau = 20;
  const touffes = 9;
  return (
    <group position={at}>
      {/* colonne : trois enveloppes de largeurs différentes (jamais de faces dans le même plan) */}
      <Lum size={[0.12 + 0.2 * colonne, H, 0.12 + 0.2 * colonne]} at={[0, H / 2, 0]} c="#e4f5ff" o={0.9 * colonne + 0.5 * filet} />
      <Lum size={[largeur, H, largeur]} at={[0, H / 2, 0]} c="#7cc8ff" o={0.45 * colonne + 0.15 * filet} />
      <Lum size={[largeur * 1.9, H * 0.9, largeur * 1.9]} at={[0, (H * 0.9) / 2, 0]} c="#3d7dff" o={0.22 * colonne} />
      {/* halo bas autour de lui */}
      <Lum size={[1.6, 2.2 + 0.6 * eclat, 1.6]} at={[0, 1.1, 0]} c="#6fb8ff" o={0.18 * eclat} />
      {/* anneau de blocs lumineux au sol (+3 cm), qui tourne */}
      {Array.from({ length: nAnneau }, (_, i) => {
        const a = (i / nAnneau) * Math.PI * 2 + t * 4;
        const k = 0.6 + 0.4 * Math.sin(i * 1.7 + t * 30);
        return <Lum key={i} size={[0.13, 0.03, 0.13]} at={[Math.cos(a) * rAnneau, 0.03, Math.sin(a) * rAnneau]} c="#9fe0ff" o={(0.9 * charge + 0.6 * eclat) * k} />;
      })}
      {/* disque lumineux au sol (+5 cm), au-dessus de l'anneau */}
      <Lum size={[rAnneau * 1.7, 0.012, rAnneau * 1.7]} at={[0, 0.05, 0]} c="#5fb2ff" o={0.35 * charge + 0.5 * eclat} />
      {/* onde de choc : un cadre de quatre barres qui s'élargit (+4 cm) */}
      {oChoc > 0.01
        ? [0, 1, 2, 3].map((i) => (
            <Joint key={i} rot={[0, 45 + i * 90, 0]}>
              <Lum size={[rChoc * 1.42, 0.02, 0.12 * (1 - choc) + 0.04]} at={[0, 0.04, rChoc]} c="#a8e4ff" o={oChoc} />
            </Joint>
          ))
        : null}
      {/* étincelles : elles convergent pendant la charge, puis jaillissent et retombent */}
      {Array.from({ length: 42 }, (_, i) => {
        const r = (k: number) => random(`${graine}e${i}${k}`);
        const a = r(1) * Math.PI * 2;
        const c = i % 3 === 0 ? '#e4f5ff' : i % 3 === 1 ? '#8fd6ff' : '#5aa8ff';
        if (t < TELEPORT_PIC) {
          // convergence en spirale
          const u = sm(0.02 + 0.08 * r(2), TELEPORT_PIC, t);
          const rr = (1 - u) * (1.6 + 1.4 * r(3));
          const aa = a + u * 3;
          const y = 0.2 + 2.2 * r(4) * (1 - u) + 0.8 * u;
          return <Lum key={i} size={[0.05, 0.05, 0.05]} at={[Math.cos(aa) * rr, y, Math.sin(aa) * rr]} c={c} o={0.9 * sm(0, 0.08, t) * (0.4 + 0.6 * u)} />;
        }
        const dt = (t - TELEPORT_PIC) * 1.6; // secondes environ
        const vh = 2 + 4 * r(5), vy = 1 + 5 * r(6);
        const d = vh * dt;
        const y = 0.9 + vy * dt - 4.9 * dt * dt;
        if (y < 0.02) return null;
        const vieE = 1 - sm(0.3 + 0.3 * r(7), 0.95, t);
        return <Lum key={i} size={[0.055, 0.055, 0.055]} at={[Math.cos(a) * d, y, Math.sin(a) * d]} c={c} o={vieE} />;
      })}
      {/* fougères soufflées */}
      {fougeres
        ? Array.from({ length: touffes }, (_, i) => {
            const r = (k: number) => random(`${graine}f${i}${k}`);
            const a = (i / touffes) * Math.PI * 2 + (r(1) - 0.5) * 0.5;
            const d = 1.3 + 1.5 * r(2);
            return <Touffe key={i} at={[Math.cos(a) * d, 0.02, Math.sin(a) * d]} ang={Math.PI / 2 - a} couche={soufflePlante(t, d)} graine={`${graine}${i}`} taille={0.8 + 0.5 * r(3)} />;
          })
        : null}
      {lumiere && eclat + charge > 0.01 ? <pointLight position={[0, 1.4, 0]} color="#8fd0ff" intensity={0.8 * charge + 7 * eclat} distance={10} decay={1.6} /> : null}
    </group>
  );
};
