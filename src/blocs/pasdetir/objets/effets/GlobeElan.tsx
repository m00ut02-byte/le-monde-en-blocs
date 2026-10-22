import React from 'react';
import { Globe, GLOBE_CENTRE, GLOBE_R, latLonVersMonde, NUAGES_R, rotationPourVoir } from '../../../geo/index';
import { LOOK_ESPACE } from '../../../geo/looks';
import type { Cam } from '../../../kit/camera';
import { Bloc, Blocs, clamp01, lisse, V3 } from './outils';

// GLOBE DE L'ÉLAN (S12) : globe de `geo/` (non modifié) qui tourne vers l'est, équateur marqué d'un anneau jaune
// au-dessus des nuages, un point sur la Floride (Cap Canaveral) et un sur Kourou, grosse flèche orange en blocs
// qui court vers l'est (vers +X, devant le globe, fixe par rapport à la caméra).
// `rotation` 0…1 = la Terre tourne de ROTATION_ELAN_MAX radians ; `fleche` 0…1 = la flèche se trace puis sa pointe claque.

export const CAP_CANAVERAL = { lat: 28.5, lon: -80.6 };
export const KOUROU = { lat: 5.2, lon: -52.8 };
export const ROTATION_ELAN_0 = rotationPourVoir(-70);
export const ROTATION_ELAN_MAX = 0.55;
export const LOOK_GLOBE_ELAN = LOOK_ESPACE;

export type PropsGlobeElan = { f: number; rotation?: number; fleche?: number; points?: number; position?: V3; echelle?: number; nuages?: number };

/** Caméra conseillée en vertical : globe entier, centre un peu au-dessus du milieu de l'image (sous-titres libres). */
export function camGlobeElan(recul = 1, position: V3 = GLOBE_CENTRE, echelle = 1): Cam {
  const d = (280 + 200 * recul) * echelle;
  return { pos: [position[0], position[1] + 8 * echelle, position[2] + d], target: [position[0], position[1] - 34 * echelle, position[2]], fov: 34 };
}

export const GlobeElan: React.FC<PropsGlobeElan> = ({ f, rotation = 0, fleche = 0, points = 1, position = GLOBE_CENTRE, echelle = 1, nuages = 0.45 }) => {
  const rot = ROTATION_ELAN_0 + clamp01(rotation) * ROTATION_ELAN_MAX;
  const R = GLOBE_R;
  // flèche : arc à la latitude −20° (sous l'équateur, ne cache ni la Floride ni Kourou), 9 m au-dessus des nuages, de −42° à +38° (repère caméra), pointe vers +X
  const Fl = clamp01(fleche);
  const fl: Bloc[] = [], bord: Bloc[] = [];
  if (Fl > 0.001) {
    const lat = (-20 * Math.PI) / 180, Ra = NUAGES_R + 9;
    const a0 = (-34 * Math.PI) / 180, a1 = (24 * Math.PI) / 180;
    const fin = a0 + (a1 - a0) * lisse(0, 0.7, Fl);
    const pt = (a: number, dl = 0, dr = 0): V3 => {
      const la = lat + dl, rr = Ra + dr;
      return [rr * Math.cos(la) * Math.sin(a), rr * Math.sin(la), rr * Math.cos(la) * Math.cos(a)];
    };
    for (let a = a0; a <= fin; a += 0.035) {
      for (const dl of [-0.018, 0.018]) fl.push({ p: pt(a, dl), s: 2.8, r: [0, a, 0] });
      bord.push({ p: pt(a, 0, -1.2), s: [3, 8.4, 3], r: [0, a, 0] });
    }
    // pointe : triangle de blocs, pop avec rebond
    const pop = lisse(0.7, 0.8, Fl) * (1 + 0.25 * Math.sin(Math.PI * lisse(0.78, 0.95, Fl)));
    if (pop > 0.01)
      for (let k = 0; k < 5; k++) {
        const a = a1 + k * 0.034 * pop;
        const n = 5 - k;
        for (let j = -n; j <= n; j++) {
          fl.push({ p: pt(a, j * 0.022 * pop), s: 2.8 * pop, r: [0, a, 0] });
        }
        bord.push({ p: pt(a, 0, -1.2), s: [3 * pop, (2 * n + 1) * 2.7 * pop + 2.4, 3 * pop], r: [0, a, 0] });
      }
  }
  const pts = clamp01(points);
  const pulse = 1 + 0.2 * Math.sin(f * 0.25);
  const lieu = (l: { lat: number; lon: number }) => latLonVersMonde(l.lat, l.lon, rot, 6.5, [0, 0, 0], R);
  return (
    <group>
      <Globe f={f} rotation={rot} position={position} echelle={echelle} nuages={nuages} />
      <group position={position} scale={echelle}>
        {/* équateur : anneau jaune au-dessus des nuages (jamais dans leur plan) */}
        <mesh rotation={[Math.PI / 2, 0, 0]} renderOrder={6}>
          <torusGeometry args={[NUAGES_R + 1.6, 0.9, 4, 120]} />
          <meshBasicMaterial color="#ffd04a" fog={false} />
        </mesh>
        {pts > 0.01
          ? [lieu(CAP_CANAVERAL), lieu(KOUROU)].map((p, i) => (
              <group key={i} position={p}>
                <mesh scale={3.2 * pts}>
                  <boxGeometry />
                  <meshBasicMaterial color={i === 0 ? '#ff5a3a' : '#ff8a2a'} fog={false} />
                </mesh>
                <mesh scale={5.4 * pts * pulse} renderOrder={7}>
                  <boxGeometry />
                  <meshBasicMaterial color={i === 0 ? '#ff5a3a' : '#ff8a2a'} transparent opacity={0.3} depthWrite={false} fog={false} />
                </mesh>
              </group>
            ))
          : null}
        <Blocs blocs={bord} couleur="#a8401a" max={400} />
        <Blocs blocs={fl} couleur="#ff8a2a" max={900} />
      </group>
    </group>
  );
};
