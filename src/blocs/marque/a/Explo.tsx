import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Cam } from '../../kit/camera';
import { POLICES, usePolicesHabillage } from '../../barrage/habillage/ui';
import { CubeCurieux } from './Mascotte';
import { PEAU_FRAMBOISE, PEAU_LAGON, PEAU_SUCRE, PEAU_VIOLET, Peau } from './palette';
import { Studio } from './Studio';

// Planche des variantes de couleur explorées à la 1re itération (même mascotte, 4 peaux) : la violette a été retenue.
// - framboise : très chaude, mais un cube rouge à gros yeux rappelle trop un héros de jeu connu ;
// - sucre (crème) : le visage le plus lisible, mais un « cube de tofu » sans caractère ;
// - lagon : frais, mais un cube vert à visage rappelle un monstre gélatineux de jeu de blocs.
// Rendu : npx remotion still src/index.ts MarqueAPlanche out/blocs/marque/a/variantes.png --props=<fichier {"explo":1}> --gl=angle

const CAM: Cam = { pos: [0.16, 1.772, 9.13], target: [0.16, 0.652, 0], fov: 11.7 };
const VARIANTES: [Peau, string][] = [
  [PEAU_VIOLET, 'VIOLET, INTÉRIEUR OR — RETENUE'],
  [PEAU_FRAMBOISE, 'FRAMBOISE — ÉCARTÉE'],
  [PEAU_SUCRE, 'SUCRE — ÉCARTÉE'],
  [PEAU_LAGON, 'LAGON — ÉCARTÉE'],
];

export const Explo: React.FC = () => {
  usePolicesHabillage();
  return (
    <AbsoluteFill style={{ background: '#140E33' }}>
      {VARIANTES.map(([p, nom], i) => (
        <div key={p.nom} style={{ position: 'absolute', left: (i % 2) * 800, top: Math.floor(i / 2) * 800, width: 800, height: 800 }}>
          <Studio width={800} height={800} cam={CAM} ambiance={p.nom === 'sucre' ? 'nuit' : 'soleil'}>
            <CubeCurieux f={0} vie={false} expr="curieux" rot={[0, 10, 0]} regard={[1, -1]} peau={p} />
          </Studio>
          <div style={{ position: 'absolute', left: 24, top: 20, fontFamily: POLICES.titre, fontWeight: 700, fontSize: 24, color: '#160B33', background: 'rgba(255,255,255,0.78)', padding: '6px 12px' }}>{nom}</div>
        </div>
      ))}
    </AbsoluteFill>
  );
};
