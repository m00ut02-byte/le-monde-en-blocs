import React from 'react';
import { AbsoluteFill, getInputProps, useCurrentFrame } from 'remotion';
import { Stage, Look } from '../../kit/Stage';
import type { Cam, V3 } from '../../kit/camera';
import { versEcran } from '../../marque';
import { VueLac, LOOK_LAC, REPERES_LAC } from '../decors/VueLac';
import { CoupeRue, LOOK_STUDIO_COUPE, REPERES_COUPE } from '../decors/CoupeRue';

// Banc d'essai de la brique « lac » (300 images) : 0-107 la grue de S02, 108-299 la coupe de S05
// (pose 108→150, remblai 150→222, levee 222→292). Calques de contrôle : bande des sous-titres, repères projetés,
// place de Mondo. Props d'entrée : { "vue": "s02" | "s05", "u", "pose", "remblai", "levee", "cam": {…}, "regle": {…}, "nu": true }.
type Props = { vue?: 's02' | 's05'; u?: number; pose?: number; remblai?: number; levee?: number; cam?: Cam; regle?: Partial<Look>; nu?: boolean };
const clamp = (v: number) => Math.min(1, Math.max(0, v));

const Point: React.FC<{ p: { x: number; y: number }; nom: string }> = ({ p, nom }) => (
  <div style={{ position: 'absolute', left: p.x - 9, top: p.y - 9, width: 18, height: 18, borderRadius: 9, background: '#ff2bd6', border: '3px solid white' }}>
    <div style={{ position: 'absolute', left: 22, top: -6, color: 'white', font: 'bold 24px sans-serif', textShadow: '0 0 4px black', whiteSpace: 'nowrap' }}>{nom}</div>
  </div>
);

export const ChicagoTestLac: React.FC = () => {
  const frame = useCurrentFrame();
  const ip = getInputProps() as Props;
  const vue = ip.vue ?? (frame < 108 ? 's02' : 's05');
  if (vue === 's02') {
    const u = ip.u ?? clamp(frame / 107);
    const cam = ip.cam ?? REPERES_LAC.cameras.s02(u);
    const m = REPERES_LAC.mondoS02;
    const q = versEcran(cam, m.regard);
    return (
      <AbsoluteFill>
        <Stage width={1080} height={1920} cam={cam} look={{ ...LOOK_LAC, ...(ip.regle ?? {}) }} frame={200 + frame} {...REPERES_LAC.ombresS02}>
          <VueLac f={200 + frame} />
        </Stage>
        {ip.nu ? null : (
          <>
            <div style={{ position: 'absolute', left: 0, right: 0, top: 1180, height: 240, background: 'rgba(255,0,0,0.12)', borderTop: '2px dashed #f55', borderBottom: '2px dashed #f55' }} />
            <div style={{ position: 'absolute', left: m.ecran.x - m.ecran.largeur / 2, top: m.ecran.y - m.ecran.largeur / 2, width: m.ecran.largeur, height: m.ecran.largeur, borderRadius: '50%', border: '4px dashed #39f' }} />
            <Point p={q} nom="regard Mondo" />
          </>
        )}
      </AbsoluteFill>
    );
  }
  const g = frame - 108;
  const pose = ip.pose ?? clamp(g / 42);
  const remblai = ip.remblai ?? clamp((g - 42) / 72);
  const levee = ip.levee ?? clamp((g - 114) / 70);
  const cam = ip.cam ?? REPERES_COUPE.cameras.s05;
  const E = REPERES_COUPE.etiquettes;
  const pts: [V3, string][] = [[E.egout, 'ÉGOUT'], [E.ancienneRue, 'ANCIENNE RUE'], [E.nouvelleRue, 'NOUVELLE RUE'], [REPERES_COUPE.porte(1, levee), 'porte']];
  const m = REPERES_COUPE.mondo.ecran;
  return (
    <AbsoluteFill>
      <Stage width={1080} height={1920} cam={cam} look={{ ...LOOK_STUDIO_COUPE, ...(ip.regle ?? {}) }} frame={frame} {...REPERES_COUPE.ombres}>
        <CoupeRue f={frame} pose={pose} remblai={remblai} levee={levee} />
      </Stage>
      {ip.nu ? null : (
        <>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 1180, height: 240, background: 'rgba(255,0,0,0.12)', borderTop: '2px dashed #f55', borderBottom: '2px dashed #f55' }} />
          <div style={{ position: 'absolute', left: m.x - m.largeur / 2, top: m.y - m.largeur / 2, width: m.largeur, height: m.largeur, borderRadius: '50%', border: '4px dashed #39f' }} />
          {pts.map(([p, nom]) => (
            <Point key={nom} p={versEcran(cam, p)} nom={nom} />
          ))}
        </>
      )}
    </AbsoluteFill>
  );
};
