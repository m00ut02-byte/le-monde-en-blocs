import React from 'react';
import { hash2 } from '../../kit/noise';

// Médaillon 2D de la Terre en coupe (calque à poser par-dessus la 3D, dans un coin, pendant la chute) :
// disque en gros pixels aux couleurs de la maquette, tunnel vertical, point orange du voyageur à `t`.

const N = 44; // pixels du dessin
const R = N / 2;
function couleur(x: number, y: number): string | null {
  const dx = x + 0.5 - R, dy = y + 0.5 - R, r = Math.hypot(dx, dy) / R;
  const g = hash2(x, y, 81);
  if (r > 1) return null;
  if (r > 0.9) return hash2(Math.floor((Math.atan2(dy, dx) + 4) * 2.2), 0, 82) > 0.45 ? (g > 0.5 ? '#3f8fd0' : '#3684c6') : g > 0.5 ? '#62b040' : '#58a438';
  if (r > 0.84) return '#8a2412';
  if (r > 0.5) return g > 0.6 ? '#f0602a' : g > 0.25 ? '#e85424' : '#dc4a20';
  if (r > 0.45) return '#e8820e';
  if (r > 0.24) return g > 0.5 ? '#ffc23a' : '#ffb62e';
  return g > 0.5 ? '#ffffff' : '#fff3c4';
}
let dessin: React.ReactNode[] | null = null;
function pixels(): React.ReactNode[] {
  if (dessin) return dessin;
  const out: React.ReactNode[] = [];
  for (let y = 0; y < N; y++) {
    let x0 = 0;
    for (let x = 1; x <= N; x++) {
      const a = couleur(x0, y), b = x < N ? couleur(x, y) : undefined;
      if (b === a) continue;
      if (a) out.push(<rect key={`${x0}/${y}`} x={x0} y={y} width={x - x0 + 0.03} height={1.03} fill={a} />);
      x0 = x;
    }
  }
  return (dessin = out);
}

export type PropsMedaillonCoupe = {
  /** image courante (le point palpite) */
  f: number;
  /** position du voyageur, 0 (haut) … 1 (bas) ; absent = pas de point */
  t?: number;
  /** 0…1 : part du tunnel dessinée (défaut 1) */
  trace?: number;
  /** largeur en pixels (défaut 260) */
  taille?: number;
  /** coin haut-gauche à l'écran ; absents = le médaillon se place dans le flux */
  x?: number;
  y?: number;
  /** 0…1 : apparition (échelle, défaut 1) */
  apparition?: number;
};

export const MedaillonCoupe: React.FC<PropsMedaillonCoupe> = ({ f, t, trace = 1, taille = 260, x, y, apparition = 1 }) => {
  const marge = taille * 0.085, d = taille - 2 * marge;
  const tr = Math.max(0, Math.min(1, trace));
  const bat = 0.5 + 0.5 * Math.sin(f * 0.45);
  return (
    <div
      style={{
        position: x === undefined ? 'relative' : 'absolute', left: x, top: y, width: taille, height: taille, borderRadius: '50%', boxSizing: 'border-box',
        background: 'radial-gradient(circle, #1a2450 0%, #0a1030 100%)', border: `${Math.round(taille * 0.027)}px solid #fff6dc`,
        boxShadow: `0 ${taille * 0.03}px ${taille * 0.08}px #000a, 0 0 ${taille * 0.12}px #ffb04055`, transform: `scale(${apparition})`,
      }}
    >
      <svg viewBox={`0 0 ${N} ${N}`} width={d} height={d} shapeRendering="crispEdges" style={{ overflow: 'visible', position: 'absolute', left: marge - taille * 0.027, top: marge - taille * 0.027 }}>
        {pixels()}
        <rect x={R - 1.5} y={0} width={3} height={N * tr} fill="#fff6dc" />
        <rect x={R - 0.8} y={0} width={1.6} height={N * tr} fill="#2a120c" />
        {t !== undefined ? (
          <>
            <rect x={R - 3.4 - bat} y={N * t - 3.4 - bat} width={6.8 + 2 * bat} height={6.8 + 2 * bat} fill="none" stroke="#ffffff" strokeWidth={0.9} />
            <rect x={R - 2.6} y={N * t - 2.6} width={5.2} height={5.2} fill="#2a120c" />
            <rect x={R - 1.9} y={N * t - 1.9} width={3.8} height={3.8} fill="#ff7a1a" />
            <rect x={R - 1.2} y={N * t - 1.9} width={2.4} height={1.4} fill="#ffffff" />
          </>
        ) : null}
      </svg>
    </div>
  );
};
