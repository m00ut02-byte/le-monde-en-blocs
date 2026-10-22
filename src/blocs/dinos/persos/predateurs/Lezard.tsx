import React from 'react';
import type { V3 } from '../../../kit/camera';
import { blinkAt, noise } from '../../../../anim/motion';
import { Bouffees, J, Pav, POUSSIERE } from './outils';
import type { Bouffee } from './outils';
import { PAL_LEZARD, lezardTex, oeilTex } from './textures';

// Petit lézard (0,35 m, vidéo 16) : dos brun à raie dorée, queue bleu-turquoise (se lit sur le vert et la litière),
// yeux pixel. `idle` : pompes, hoche la tête, queue qui s'enroule ; `detale` : sprint à 3 m/s, ondulation du corps.
// Repère : regarde +Z, `at` = sol sous le milieu du corps.

export type ActionLezard = 'idle' | 'detale';
export type LezardProps = { f: number; action?: ActionLezard; at?: V3; yaw?: number; taille?: number; graine?: string; effets?: boolean };
export const LEZARD = { vitesse: 0.1, cycle: 6 };

export const Lezard: React.FC<LezardProps> = ({ f, action = 'idle', at = [0, 0, 0], yaw = 0, taille = 1, graine = 'lz', effets = true }) => {
  const court = action === 'detale';
  const ph = (2 * Math.PI * f) / LEZARD.cycle;
  const adv = court ? LEZARD.vitesse * f : 0;
  // pompes : deux poussées rapides toutes les 45 images
  const k = f % 45;
  const pompe = court ? 0 : k < 12 ? Math.abs(Math.sin((k / 12) * 2 * Math.PI)) : 0;
  const ondule = court ? 18 * Math.sin(ph) : 4 * noise(graine + 'o', f / 30);
  const tete = court ? -ondule * 0.6 : 18 * noise(graine + 't', f / 14);
  const ouv = 3 * blinkAt(f, 14 + Math.floor(f / 50) * 50);
  const oeil = oeilTex('rond', ouv, 0.7, 0, '#c8a020', PAL_LEZARD.dos[0]);
  const oeilB = oeilTex('rond', ouv, -0.7, 0, '#c8a020', PAL_LEZARD.dos[0]);
  const dos = lezardTex('dos'), flanc = lezardTex('flanc'), ventre = lezardTex('ventre'), qt = lezardTex('queue');
  const faces = { py: dos, ny: ventre, px: flanc, nx: flanc, pz: flanc, nz: flanc };
  const poussiere: Bouffee[] = [];
  if (court && effets) for (let t0 = Math.max(0, Math.floor((f - 10) / 3) * 3); t0 <= f; t0 += 3) poussiere.push({ t0, p: [0, 0.005, LEZARD.vitesse * t0 - 0.05], force: 0.12 });
  // queue : 4 segments, suivi décalé
  let queue: React.ReactNode = null;
  for (let i = 3; i >= 0; i--) {
    const w = 0.032 - i * 0.006;
    const a = court ? 24 * Math.sin(ph - 0.9 * (i + 1)) : 14 * Math.sin(f / 9 - i * 0.8) * (i / 3);
    queue = (
      <J at={i === 0 ? [0, 0, -0.06] : [0, 0, -0.045]} rot={[court ? 4 : 0, Math.max(-40, Math.min(40, a)), 0]}>
        <Pav t={[w, w * 0.8, 0.05]} at={[0, 0, -0.022]} tex={qt} />
        {queue}
      </J>
    );
  }
  const patte = (sx: number, avant: boolean) => {
    const p = court ? Math.sin(ph + (sx > 0 === avant ? 0 : Math.PI)) : 0;
    return (
      <J key={`${sx}${avant}`} at={[sx * 0.026, 0.0, avant ? 0.04 : -0.04]} rot={[0, sx * (avant ? 30 : -30) + 35 * p, sx * (-25 - (court ? 20 * Math.max(0, -p) : 10 * pompe))]}>
        <Pav t={[0.04, 0.012, 0.014]} at={[sx * 0.02, 0, 0]} tex={flanc} />
        <Pav t={[0.012, 0.022, 0.012]} at={[sx * 0.04, -0.01, 0]} tex={flanc} />
      </J>
    );
  };
  return (
    <group position={at} rotation={[0, (yaw * Math.PI) / 180, 0]} scale={taille}>
      <group position={[0, 0, adv]}>
        <J at={[0, 0.026 + 0.012 * pompe + (court ? 0.004 * Math.abs(Math.sin(ph)) : 0), 0]} rot={[court ? 3 : -6 * pompe, ondule * 0.5, 0]}>
          <Pav t={[0.05, 0.026, 0.13]} at={[0, 0, 0]} tex={flanc} faces={faces} />
          {[1, -1].map((sx) => [true, false].map((av) => patte(sx, av)))}
          {queue}
          <J at={[0, 0.006, 0.065]} rot={[-8 * pompe, tete, 0]}>
            <Pav t={[0.038, 0.026, 0.055]} at={[0, 0, 0.025]} tex={flanc} faces={faces} />
            <Pav t={[0.026, 0.016, 0.03]} at={[0, -0.003, 0.06]} tex={dos} />
            {[1, -1].map((sx) => (
              <Pav key={sx} t={[0.012, 0.013, 0.014]} at={[sx * 0.016, 0.009, 0.032]} tex={oeil} faces={{ px: oeil, nx: oeilB, pz: oeil }} rough={0.4} ombre={false} />
            ))}
          </J>
        </J>
      </group>
      <Bouffees f={f} liste={poussiere} couleurs={POUSSIERE} n={4} duree={12} taille={0.03} monte={0.04} graine={graine} />
    </group>
  );
};
