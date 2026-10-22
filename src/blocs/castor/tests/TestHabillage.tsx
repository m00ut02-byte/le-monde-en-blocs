import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Habillage, Projeter } from '../Habillage';
import { SHOTS, W } from '../timing';
import type { V3 } from '../../kit/camera';

// Test de l'habillage seul : fond neutre (dégradé paysage), voix = null (minutage de repli),
// projection factice où le barrage est une ligne verticale au centre de l'écran.

const DAM: [V3, V3] = [
  [0, 0, 0],
  [100, 0, 0],
];
const HAUT_DAM = 430;
const BAS_DAM = 1290;
const projeter: Projeter = (p) => ({ x: W / 2, y: HAUT_DAM + (p[0] / 100) * (BAS_DAM - HAUT_DAM), visible: true });

const planDe = (f: number) => (Object.values(SHOTS).find((s) => f >= s.from && f < s.to) ?? SHOTS.E).id;

export const CastorTestHabillage: React.FC = () => {
  const f = useCurrentFrame();
  const plan = planDe(f);
  return (
    <AbsoluteFill
      style={{
        background:
          plan === 'C'
            ? 'linear-gradient(180deg, #2f5a3a 0%, #3b6b45 40%, #2c5f6e 60%, #335a3a 100%)'
            : 'linear-gradient(180deg, #8EC3EA 0%, #F3D3A0 46%, #E9B577 52%, #6E9A48 53%, #3E6A2E 80%, #2B4A22 100%)',
      }}
    >
      {plan === 'C' ? (
        <div style={{ position: 'absolute', left: W / 2 - 16, top: HAUT_DAM, width: 32, height: BAS_DAM - HAUT_DAM, background: '#6b4a2c' }} />
      ) : null}
      <Habillage f={f} voix={null} projeter={projeter} damEnds={DAM} />
      <div style={{ position: 'absolute', left: 16, bottom: 12, fontFamily: 'monospace', fontSize: 26, color: 'rgba(255,255,255,0.7)' }}>
        {`f ${f} · plan ${plan}`}
      </div>
    </AbsoluteFill>
  );
};
